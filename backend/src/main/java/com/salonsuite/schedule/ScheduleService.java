package com.salonsuite.schedule;

import com.salonsuite.branch.Branch;
import com.salonsuite.branch.BranchRepository;
import com.salonsuite.common.exception.ApiException;
import com.salonsuite.employee.Employee;
import com.salonsuite.employee.EmployeeRepository;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ScheduleService {

    private final BranchRepository branchRepository;
    private final EmployeeRepository employeeRepository;
    private final HolidayRepository holidayRepository;

    public ScheduleService(
            BranchRepository branchRepository,
            EmployeeRepository employeeRepository,
            HolidayRepository holidayRepository) {
        this.branchRepository = branchRepository;
        this.employeeRepository = employeeRepository;
        this.holidayRepository = holidayRepository;
    }

    @Transactional(readOnly = true)
    public ScheduleResponse get(Long branchId) {
        Branch branch = findBranch(branchId);
        List<HolidayResponse> holidays = holidayRepository.findByBranchIdOrderByDateAsc(branchId).stream()
                .map(h -> new HolidayResponse(h.getId(), h.getDate(), h.getName(), h.getDescription()))
                .toList();
        List<EmployeeSchedule> employees = employeeRepository
                .findByBranchIdAndActiveTrueOrderByNameAsc(branchId).stream()
                .map(this::toEmployeeSchedule)
                .toList();

        return new ScheduleResponse(
                branch.getId(),
                branch.getName(),
                Set.copyOf(branch.getWeeklyOffDays()),
                holidays,
                employees
        );
    }

    @Transactional
    public ScheduleResponse updateBranchWeeklyOff(Long branchId, Set<DayOfWeek> days) {
        Branch branch = findBranch(branchId);
        branch.setWeeklyOffDays(days == null ? new LinkedHashSet<>() : new LinkedHashSet<>(days));
        branchRepository.save(branch);
        return get(branchId);
    }

    @Transactional
    public HolidayResponse addHoliday(Long branchId, LocalDate date, String name, String description) {
        Branch branch = findBranch(branchId);
        if (holidayRepository.existsByBranchIdAndDate(branchId, date)) {
            throw ApiException.conflict("A holiday already exists on " + date + " for this branch.");
        }
        Holiday holiday = Holiday.builder()
                .branch(branch)
                .date(date)
                .name(name == null || name.isBlank() ? "Salon holiday" : name.trim())
                .description(description)
                .build();
        Holiday saved = holidayRepository.save(holiday);
        return new HolidayResponse(saved.getId(), saved.getDate(), saved.getName(), saved.getDescription());
    }

    @Transactional
    public void deleteHoliday(Long holidayId) {
        if (!holidayRepository.existsById(holidayId)) {
            throw ApiException.notFound("Holiday not found.");
        }
        holidayRepository.deleteById(holidayId);
    }

    @Transactional
    public EmployeeSchedule updateEmployeeWeeklyOff(Long employeeId, Set<DayOfWeek> days) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> ApiException.notFound("Team member not found."));
        employee.setWeeklyOffDays(days == null ? new LinkedHashSet<>() : new LinkedHashSet<>(days));
        employeeRepository.save(employee);
        return toEmployeeSchedule(employee);
    }

    @Transactional(readOnly = true)
    public boolean isBranchClosedOn(Long branchId, LocalDate date) {
        Branch branch = findBranch(branchId);
        if (branch.getWeeklyOffDays().contains(date.getDayOfWeek())) {
            return true;
        }
        return holidayRepository.existsByBranchIdAndDate(branchId, date);
    }

    @Transactional(readOnly = true)
    public String closureReason(Long branchId, LocalDate date) {
        return holidayRepository.findByBranchIdAndDateBetweenOrderByDateAsc(branchId, date, date).stream()
                .findFirst()
                .map(Holiday::getName)
                .orElse(null);
    }

    private Branch findBranch(Long branchId) {
        return branchRepository.findById(branchId)
                .orElseThrow(() -> ApiException.notFound("Branch not found."));
    }

    private EmployeeSchedule toEmployeeSchedule(Employee employee) {
        return new EmployeeSchedule(
                employee.getId(),
                employee.getName(),
                employee.getDesignation(),
                employee.getColor(),
                Set.copyOf(employee.getWeeklyOffDays())
        );
    }

    public record ScheduleResponse(
            Long branchId,
            String branchName,
            Set<DayOfWeek> weeklyOffDays,
            List<HolidayResponse> holidays,
            List<EmployeeSchedule> employees
    ) {
    }

    public record EmployeeSchedule(
            Long id,
            String name,
            String designation,
            String color,
            Set<DayOfWeek> weeklyOffDays
    ) {
    }

    public record HolidayResponse(Long id, LocalDate date, String name, String description) {
    }
}
