package com.salonsuite.appointment;

import com.salonsuite.branch.Branch;
import com.salonsuite.branch.BranchRepository;
import com.salonsuite.catalog.SalonService;
import com.salonsuite.catalog.SalonServiceRepository;
import com.salonsuite.common.exception.ApiException;
import com.salonsuite.customer.Customer;
import com.salonsuite.customer.CustomerRepository;
import com.salonsuite.employee.Employee;
import com.salonsuite.employee.EmployeeRepository;
import com.salonsuite.schedule.ScheduleService;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppointmentService {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("d MMM, h:mm a");

    private final AppointmentRepository appointmentRepository;
    private final BranchRepository branchRepository;
    private final EmployeeRepository employeeRepository;
    private final SalonServiceRepository salonServiceRepository;
    private final CustomerRepository customerRepository;
    private final ScheduleService scheduleService;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            BranchRepository branchRepository,
            EmployeeRepository employeeRepository,
            SalonServiceRepository salonServiceRepository,
            CustomerRepository customerRepository,
            ScheduleService scheduleService) {
        this.appointmentRepository = appointmentRepository;
        this.branchRepository = branchRepository;
        this.employeeRepository = employeeRepository;
        this.salonServiceRepository = salonServiceRepository;
        this.customerRepository = customerRepository;
        this.scheduleService = scheduleService;
    }

    @Transactional(readOnly = true)
    public List<AppointmentDtos.AppointmentResponse> list(Long branchId, LocalDate from, LocalDate to) {
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();
        List<Appointment> appointments = branchId == null
                ? appointmentRepository.findForRangeAllBranches(start, end)
                : appointmentRepository.findForRange(branchId, start, end);
        return appointments.stream().map(AppointmentMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public AppointmentDtos.AppointmentResponse get(Long id) {
        return AppointmentMapper.toResponse(find(id));
    }

    @Transactional(readOnly = true)
    public AppointmentDtos.DaySummary summary(Long branchId, LocalDate date) {
        List<AppointmentDtos.AppointmentResponse> appointments = list(branchId, date, date);
        int booked = 0, completed = 0, cancelled = 0, upcoming = 0;
        BigDecimal scheduledValue = BigDecimal.ZERO;
        BigDecimal completedValue = BigDecimal.ZERO;

        for (AppointmentDtos.AppointmentResponse appointment : appointments) {
            switch (appointment.status()) {
                case CANCELLED -> cancelled++;
                case NO_SHOW -> cancelled++;
                case COMPLETED -> {
                    completed++;
                    completedValue = completedValue.add(appointment.payable());
                }
                case IN_PROGRESS -> upcoming++;
                default -> booked++;
            }
            if (appointment.status() != AppointmentStatus.CANCELLED
                    && appointment.status() != AppointmentStatus.NO_SHOW) {
                scheduledValue = scheduledValue.add(appointment.payable());
            }
        }
        upcoming += booked;

        return new AppointmentDtos.DaySummary(
                date.toString(), appointments.size(), booked, completed, cancelled, upcoming,
                scheduledValue, completedValue);
    }

    @Transactional
    public AppointmentDtos.AppointmentResponse create(AppointmentDtos.AppointmentRequest request, String actor) {
        Resolved resolved = resolve(request, null);

        Appointment appointment = Appointment.builder()
                .code("TMP-" + UUID.randomUUID())
                .branch(resolved.branch())
                .employee(resolved.employee())
                .customer(resolved.customer())
                .guestName(resolved.guestName())
                .guestMobile(resolved.guestMobile())
                .startAt(resolved.start())
                .endAt(resolved.end())
                .status(request.status() == null ? AppointmentStatus.BOOKED : request.status())
                .source(request.source() == null ? AppointmentSource.WALK_IN : request.source())
                .notes(request.notes())
                .totalAmount(resolved.total())
                .discount(resolved.discount())
                .createdBy(actor)
                .build();

        resolved.services().forEach(service -> appointment.addItem(AppointmentItem.builder()
                .service(service)
                .serviceName(service.getName())
                .price(service.getPrice())
                .durationMinutes(service.getDurationMinutes())
                .build()));

        Appointment saved = appointmentRepository.saveAndFlush(appointment);
        saved.setCode(String.format("APT-%05d", saved.getId()));
        saved = appointmentRepository.save(saved);

        return AppointmentMapper.toResponse(saved);
    }

    @Transactional
    public AppointmentDtos.AppointmentResponse update(Long id, AppointmentDtos.AppointmentRequest request) {
        Appointment appointment = find(id);
        Resolved resolved = resolve(request, id);

        appointment.setBranch(resolved.branch());
        appointment.setEmployee(resolved.employee());
        appointment.setCustomer(resolved.customer());
        appointment.setGuestName(resolved.guestName());
        appointment.setGuestMobile(resolved.guestMobile());
        appointment.setStartAt(resolved.start());
        appointment.setEndAt(resolved.end());
        appointment.setNotes(request.notes());
        appointment.setTotalAmount(resolved.total());
        appointment.setDiscount(resolved.discount());
        if (request.source() != null) {
            appointment.setSource(request.source());
        }
        if (request.status() != null) {
            appointment.setStatus(request.status());
        }

        appointment.getItems().clear();
        resolved.services().forEach(service -> appointment.addItem(AppointmentItem.builder()
                .service(service)
                .serviceName(service.getName())
                .price(service.getPrice())
                .durationMinutes(service.getDurationMinutes())
                .build()));

        return AppointmentMapper.toResponse(appointmentRepository.save(appointment));
    }

    @Transactional
    public AppointmentDtos.AppointmentResponse changeStatus(Long id, AppointmentDtos.StatusRequest request, String actor) {
        Appointment appointment = find(id);
        AppointmentStatus previous = appointment.getStatus();

        if (request.status() == AppointmentStatus.CANCELLED) {
            appointment.setCancelReason(request.reason() == null || request.reason().isBlank()
                    ? "Cancelled by " + actor
                    : request.reason().trim());
        }

        appointment.setStatus(request.status());

        if (request.status() == AppointmentStatus.COMPLETED && previous != AppointmentStatus.COMPLETED) {
            Customer customer = appointment.getCustomer();
            if (customer != null) {
                customer.setTotalVisits(customer.getTotalVisits() + 1);
                customer.setLastVisitAt(appointment.getEndAt()
                        .atZone(ZoneId.systemDefault()).toInstant());
                customerRepository.save(customer);
            }
        }
        if (previous == AppointmentStatus.COMPLETED
                && request.status() != AppointmentStatus.COMPLETED
                && appointment.getCustomer() != null) {
            Customer customer = appointment.getCustomer();
            customer.setTotalVisits(Math.max(0, customer.getTotalVisits() - 1));
            customerRepository.save(customer);
        }

        return AppointmentMapper.toResponse(appointmentRepository.save(appointment));
    }

    @Transactional
    public void delete(Long id) {
        Appointment appointment = find(id);
        appointmentRepository.delete(appointment);
    }

    private Appointment find(Long id) {
        return appointmentRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Appointment not found."));
    }

    private record Resolved(
            Branch branch,
            Employee employee,
            Customer customer,
            String guestName,
            String guestMobile,
            List<SalonService> services,
            LocalDateTime start,
            LocalDateTime end,
            BigDecimal total,
            BigDecimal discount
    ) {
    }

    private Resolved resolve(AppointmentDtos.AppointmentRequest request, Long excludeId) {
        Branch branch = branchRepository.findById(request.branchId())
                .orElseThrow(() -> ApiException.notFound("Branch not found."));

        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> ApiException.notFound("Team member not found."));

        if (!employee.getBranch().getId().equals(branch.getId())) {
            throw ApiException.badRequest(employee.getName() + " is not assigned to " + branch.getName() + ".");
        }
        if (!employee.isActive()) {
            throw ApiException.badRequest(employee.getName() + " is no longer an active team member.");
        }

        List<Long> distinctIds = request.serviceIds().stream().distinct().toList();
        List<SalonService> services = salonServiceRepository.findAllById(distinctIds);
        if (services.size() != distinctIds.size()) {
            throw ApiException.badRequest("One or more selected services are no longer available.");
        }
        if (services.isEmpty()) {
            throw ApiException.badRequest("Select at least one service.");
        }

        int duration = services.stream().mapToInt(SalonService::getDurationMinutes).sum();
        LocalDateTime start = request.startAt().withSecond(0).withNano(0);
        LocalDateTime end = start.plusMinutes(duration);

        if (!end.toLocalDate().equals(start.toLocalDate())) {
            throw ApiException.badRequest("This appointment would run past midnight. Choose an earlier start time.");
        }

        validateClosedDays(branch, employee, start.toLocalDate());

        LocalTime opening = branch.getOpeningTime();
        LocalTime closing = branch.getClosingTime();
        if (start.toLocalTime().isBefore(opening) || end.toLocalTime().isAfter(closing)) {
            throw ApiException.badRequest(String.format(
                    "%s opens at %s and closes at %s. This appointment would run %s – %s.",
                    branch.getName(), opening, closing, start.toLocalTime().format(TIME), end.toLocalTime().format(TIME)));
        }

        validateNoOverlap(employee, start, end, excludeId);

        BigDecimal total = services.stream()
                .map(SalonService::getPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal discount = request.discount() == null ? BigDecimal.ZERO : request.discount();
        if (discount.signum() < 0) {
            throw ApiException.badRequest("Discount cannot be negative.");
        }
        if (discount.compareTo(total) > 0) {
            throw ApiException.badRequest("Discount cannot be more than the total amount.");
        }

        Customer customer = null;
        if (request.customerId() != null) {
            customer = customerRepository.findById(request.customerId())
                    .orElseThrow(() -> ApiException.notFound("Client not found."));
        }

        String guestName = request.guestName() == null ? null : request.guestName().trim();
        if (customer == null && (guestName == null || guestName.isBlank())) {
            guestName = request.guestMobile() == null || request.guestMobile().isBlank()
                    ? "Walk-in guest"
                    : "Guest " + request.guestMobile().trim();
        }

        return new Resolved(branch, employee, customer,
                customer == null ? guestName : null,
                customer == null ? request.guestMobile() : null,
                services, start, end, total, discount);
    }

    private void validateClosedDays(Branch branch, Employee employee, LocalDate date) {
        DayOfWeek day = date.getDayOfWeek();
        String dayLabel = day.name().charAt(0) + day.name().substring(1).toLowerCase();

        if (branch.getWeeklyOffDays().contains(day)) {
            throw ApiException.conflict(branch.getName() + " is closed every " + dayLabel + ".");
        }
        String holiday = scheduleService.closureReason(branch.getId(), date);
        if (holiday != null) {
            throw ApiException.conflict(branch.getName() + " is closed on " + date + " (" + holiday + ").");
        }
        if (employee.getWeeklyOffDays().contains(day)) {
            throw ApiException.conflict(employee.getName() + " is on weekly off every " + dayLabel + ".");
        }
    }

    private void validateNoOverlap(Employee employee, LocalDateTime start, LocalDateTime end, Long excludeId) {
        boolean overlaps = appointmentRepository.existsOverlap(
                employee.getId(), start, end, excludeId == null ? -1L : excludeId);
        if (!overlaps) {
            return;
        }

        List<Appointment> sameDay = appointmentRepository.findForEmployee(
                employee.getId(), start.toLocalDate().atStartOfDay(), start.toLocalDate().plusDays(1).atStartOfDay());

        String conflict = sameDay.stream()
                .filter(existing -> existing.getStartAt().isBefore(end) && existing.getEndAt().isAfter(start))
                .filter(existing -> excludeId == null || !existing.getId().equals(excludeId))
                .findFirst()
                .map(existing -> existing.getStartAt().format(DATE_TIME) + " – "
                        + existing.getEndAt().format(TIME)
                        + (existing.getCustomer() == null ? "" : " (" + existing.getCustomer().getFirstName() + ")"))
                .orElse("another booking");

        throw ApiException.conflict(employee.getName() + " is already booked at " + conflict
                + ". Pick a different time or stylist.");
    }

}
