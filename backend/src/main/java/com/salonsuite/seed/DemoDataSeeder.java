package com.salonsuite.seed;

import com.salonsuite.appointment.Appointment;
import com.salonsuite.appointment.AppointmentItem;
import com.salonsuite.appointment.AppointmentRepository;
import com.salonsuite.appointment.AppointmentSource;
import com.salonsuite.appointment.AppointmentStatus;
import com.salonsuite.branch.Branch;
import com.salonsuite.branch.BranchRepository;
import com.salonsuite.catalog.SalonService;
import com.salonsuite.catalog.SalonServiceRepository;
import com.salonsuite.catalog.ServiceCategory;
import com.salonsuite.customer.Customer;
import com.salonsuite.customer.CustomerRepository;
import com.salonsuite.employee.Employee;
import com.salonsuite.employee.EmployeeRepository;
import com.salonsuite.schedule.Holiday;
import com.salonsuite.schedule.HolidayRepository;
import com.salonsuite.user.Role;
import com.salonsuite.user.User;
import com.salonsuite.user.UserRepository;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates a realistic demo dataset the first time the application starts.
 * Safe to run repeatedly: it exits immediately if users already exist.
 *
 * <p>The seed is date-aware: stylist off-days and holidays never collide with the
 * day the demo is first opened, so the calendar always tells a coherent story.</p>
 */
@Component
@Order(1)
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private static final DayOfWeek[] OFF_ROTATION = {
            DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY,
            DayOfWeek.FRIDAY, DayOfWeek.SATURDAY, DayOfWeek.SUNDAY
    };

    private final UserRepository userRepository;
    private final BranchRepository branchRepository;
    private final EmployeeRepository employeeRepository;
    private final SalonServiceRepository salonServiceRepository;
    private final CustomerRepository customerRepository;
    private final AppointmentRepository appointmentRepository;
    private final HolidayRepository holidayRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean seedEnabled;

    public DemoDataSeeder(
            UserRepository userRepository,
            BranchRepository branchRepository,
            EmployeeRepository employeeRepository,
            SalonServiceRepository salonServiceRepository,
            CustomerRepository customerRepository,
            AppointmentRepository appointmentRepository,
            HolidayRepository holidayRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.demo.seed:true}") boolean seedEnabled) {
        this.userRepository = userRepository;
        this.branchRepository = branchRepository;
        this.employeeRepository = employeeRepository;
        this.salonServiceRepository = salonServiceRepository;
        this.customerRepository = customerRepository;
        this.appointmentRepository = appointmentRepository;
        this.holidayRepository = holidayRepository;
        this.passwordEncoder = passwordEncoder;
        this.seedEnabled = seedEnabled;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedEnabled || userRepository.count() > 0) {
            if (seedEnabled) {
                log.info("Demo data already present — skipping seed.");
            }
            return;
        }
        log.info("Seeding demo salon data…");

        LocalDate today = LocalDate.now();
        List<Branch> branches = seedBranches(today);
        Branch kp = branches.get(0);
        Branch baner = branches.get(1);
        Branch viman = branches.get(2);

        List<SalonService> services = seedServices();
        List<Employee> kpStaff = seedKpStaff(kp, services, today);
        seedSecondaryStaff(baner, viman, services, today);
        List<Customer> customers = seedCustomers(kp);
        seedUsers(kp, baner);
        seedHolidays(kp, baner, viman, today);
        seedAppointments(kp, kpStaff, services, customers, today);

        log.info("Demo data ready: {} branches, {} services, {} team members, {} clients",
                branches.size(), services.size(), employeeRepository.count(), customers.size());
    }

    /** Stylists never get an off-day on {@code today}, so the first calendar is fully staffed. */
    private Set<DayOfWeek> offFor(LocalDate today, int slot) {
        for (int step = 0; step < OFF_ROTATION.length; step++) {
            DayOfWeek candidate = OFF_ROTATION[(slot + step) % OFF_ROTATION.length];
            if (candidate != today.getDayOfWeek()) {
                return Set.of(candidate);
            }
        }
        return Set.of();
    }

    private List<Branch> seedBranches(LocalDate today) {
        DayOfWeek headOfficeOff = today.getDayOfWeek() == DayOfWeek.MONDAY
                ? DayOfWeek.TUESDAY
                : DayOfWeek.MONDAY;

        Branch kp = Branch.builder()
                .name("Gazelle Salon — Koregaon Park")
                .code("KPG")
                .address("Lane 6, North Main Road, Koregaon Park")
                .city("Pune")
                .phone("+91 20 4123 8890")
                .email("koregaonpark@gazellesalon.in")
                .openingTime(LocalTime.of(9, 0))
                .closingTime(LocalTime.of(21, 0))
                .weeklyOffDays(new LinkedHashSet<>(Set.of(headOfficeOff)))
                .build();

        Branch baner = Branch.builder()
                .name("Gazelle Salon — Baner")
                .code("BNR")
                .address("Balewadi High Street, Baner")
                .city("Pune")
                .phone("+91 20 4123 8891")
                .email("baner@gazellesalon.in")
                .openingTime(LocalTime.of(10, 0))
                .closingTime(LocalTime.of(21, 0))
                .weeklyOffDays(new LinkedHashSet<>(Set.of(DayOfWeek.TUESDAY)))
                .build();

        Branch viman = Branch.builder()
                .name("Gazelle Salon — Viman Nagar")
                .code("VMN")
                .address("Phoenix Marketcity Road, Viman Nagar")
                .city("Pune")
                .phone("+91 20 4123 8892")
                .email("vimannagar@gazellesalon.in")
                .openingTime(LocalTime.of(9, 30))
                .closingTime(LocalTime.of(21, 30))
                .weeklyOffDays(new LinkedHashSet<>(Set.of(DayOfWeek.WEDNESDAY)))
                .build();

        return branchRepository.saveAll(List.of(kp, baner, viman));
    }

    private List<SalonService> seedServices() {
        List<SalonService> services = new ArrayList<>();
        services.add(service("Haircut & Styling", ServiceCategory.HAIR, 60, 800, "Consultation, precision cut and blow-dry finish."));
        services.add(service("Blow Dry & Ironing", ServiceCategory.HAIR, 45, 600, "Smooth, camera-ready finish."));
        services.add(service("Global Hair Colour", ServiceCategory.HAIR, 120, 3500, "Ammonia-free global colour with gloss."));
        services.add(service("Balayage / Highlights", ServiceCategory.HAIR, 180, 6500, "Hand-painted dimension by a senior colourist."));
        services.add(service("Keratin Smoothening", ServiceCategory.HAIR, 150, 4500, "Frizz-free, salon-smooth hair for 3 months."));
        services.add(service("Hair Spa", ServiceCategory.SPA, 60, 1500, "Deep-conditioning ritual with scalp massage."));
        services.add(service("Head Massage", ServiceCategory.SPA, 30, 500, "Warm oil champi to release tension."));
        services.add(service("Hydra Glow Facial", ServiceCategory.SKIN, 60, 1800, "Hydration boost with lymphatic massage."));
        services.add(service("Clean-up", ServiceCategory.SKIN, 45, 900, "Deep cleanse, exfoliation and mask."));
        services.add(service("De-Tan", ServiceCategory.SKIN, 30, 700, "Tan removal for face and neck."));
        services.add(service("Chemical Peel", ServiceCategory.SKIN, 60, 2500, "Resurfacing peel by a skin therapist."));
        services.add(service("Manicure", ServiceCategory.NAILS, 45, 700, "Shape, cuticle care and polish."));
        services.add(service("Pedicure", ServiceCategory.NAILS, 60, 900, "Spa pedicure with callus care."));
        services.add(service("Gel Nail Extensions", ServiceCategory.NAILS, 120, 2200, "Light-cured extensions with art."));
        services.add(service("Party Makeup", ServiceCategory.MAKEUP, 60, 2500, "Evening look with lashes."));
        services.add(service("Engagement Makeup", ServiceCategory.MAKEUP, 120, 8000, "HD makeup with draping."));
        services.add(service("Bridal Makeup", ServiceCategory.BRIDAL, 180, 12000, "Bridal trial, HD base and hair styling."));
        services.add(service("Men's Haircut", ServiceCategory.GROOMING, 45, 500, "Clipper and scissor cut with styling."));
        services.add(service("Beard Shaping", ServiceCategory.GROOMING, 30, 400, "Line-up, trim and hot towel."));
        services.add(service("Body Massage", ServiceCategory.SPA, 90, 2800, "Aroma full-body relaxation massage."));
        return salonServiceRepository.saveAll(services);
    }

    private SalonService service(String name, ServiceCategory category, int minutes, int price, String description) {
        return SalonService.builder()
                .name(name)
                .category(category)
                .durationMinutes(minutes)
                .price(BigDecimal.valueOf(price))
                .description(description)
                .build();
    }

    private List<Employee> seedKpStaff(Branch branch, List<SalonService> services, LocalDate today) {
        List<Employee> staff = new ArrayList<>();
        staff.add(employee("Sunita Deshmukh", "KPG-01", "Senior Hair Stylist", "#B0683F", 8, branch,
                offFor(today, 0), services, "Haircut & Styling", "Blow Dry & Ironing", "Global Hair Colour", "Keratin Smoothening"));
        staff.add(employee("Tanuja Kulkarni", "KPG-02", "Senior Beautician", "#C2557A", 10, branch,
                offFor(today, 1), services, "Head Massage", "Hair Spa", "Hydra Glow Facial", "Clean-up", "De-Tan"));
        staff.add(employee("Shabana Sheikh", "KPG-03", "Hair Colour Specialist", "#7A5BB5", 12, branch,
                offFor(today, 2), services, "Global Hair Colour", "Balayage / Highlights", "Haircut & Styling"));
        staff.add(employee("Anahita Rao", "KPG-04", "Skin Therapist", "#2F7D6D", 10, branch,
                offFor(today, 3), services, "Hydra Glow Facial", "Chemical Peel", "Clean-up", "De-Tan"));
        staff.add(employee("Tarsha Fernandes", "KPG-05", "Nail Artist", "#3D6FB4", 9, branch,
                offFor(today, 4), services, "Manicure", "Pedicure", "Gel Nail Extensions"));
        staff.add(employee("Pratima Joshi", "KPG-06", "Beautician", "#A86B2D", 7, branch,
                offFor(today, 5), services, "Manicure", "Pedicure", "Clean-up"));
        staff.add(employee("Rajashree Patil", "KPG-07", "Makeup Artist", "#9B3D5E", 12, branch,
                offFor(today, 6), services, "Party Makeup", "Engagement Makeup", "Bridal Makeup"));
        staff.add(employee("Amol Kadam", "KPG-08", "Barber", "#4A4A4A", 6, branch,
                offFor(today, 7), services, "Men's Haircut", "Beard Shaping"));
        staff.add(employee("Akshada More", "KPG-09", "Spa Therapist", "#6C7F4B", 8, branch,
                offFor(today, 8), services, "Body Massage", "Head Massage", "Hair Spa"));
        staff.add(employee("Vrushali Gaikwad", "KPG-10", "Bridal Specialist", "#B5854A", 11, branch,
                offFor(today, 9), services, "Bridal Makeup", "Engagement Makeup", "Party Makeup"));
        return employeeRepository.saveAll(staff);
    }

    private void seedSecondaryStaff(Branch baner, Branch viman, List<SalonService> services, LocalDate today) {
        List<Employee> staff = new ArrayList<>();
        staff.add(employee("Ritika Shah", "BNR-01", "Senior Stylist", "#B0683F", 8, baner,
                offFor(today, 1), services, "Haircut & Styling", "Global Hair Colour", "Hair Spa"));
        staff.add(employee("Sneha Iyer", "BNR-02", "Beautician", "#C2557A", 8, baner,
                offFor(today, 2), services, "Hydra Glow Facial", "Clean-up", "Manicure", "Pedicure"));
        staff.add(employee("Farhan Qureshi", "BNR-03", "Barber", "#4A4A4A", 6, baner,
                offFor(today, 3), services, "Men's Haircut", "Beard Shaping"));
        staff.add(employee("Pooja Bhosale", "BNR-04", "Makeup Artist", "#9B3D5E", 10, baner,
                offFor(today, 4), services, "Party Makeup", "Engagement Makeup", "Bridal Makeup"));
        staff.add(employee("Aarti Pawar", "VMN-01", "Salon Manager", "#2F7D6D", 5, viman,
                offFor(today, 5), services, "Haircut & Styling", "Hydra Glow Facial"));
        staff.add(employee("Sonal Mehta", "VMN-02", "Nail Artist", "#3D6FB4", 9, viman,
                offFor(today, 6), services, "Manicure", "Pedicure", "Gel Nail Extensions"));
        staff.add(employee("Kabir Singh", "VMN-03", "Barber", "#4A4A4A", 7, viman,
                offFor(today, 7), services, "Men's Haircut", "Beard Shaping"));
        staff.add(employee("Meera Kulkarni", "VMN-04", "Spa Therapist", "#6C7F4B", 8, viman,
                offFor(today, 8), services, "Body Massage", "Head Massage", "Hair Spa"));
        employeeRepository.saveAll(staff);
    }

    private Employee employee(
            String name, String code, String designation, String color, int commission, Branch branch,
            Set<DayOfWeek> offDays, List<SalonService> allServices, String... skillNames) {

        Set<SalonService> skills = new LinkedHashSet<>();
        for (String skill : skillNames) {
            allServices.stream()
                    .filter(service -> service.getName().equals(skill))
                    .findFirst()
                    .ifPresent(skills::add);
        }
        return Employee.builder()
                .name(name)
                .code(code)
                .designation(designation)
                .phone("+91 98220 " + (10000 + Math.abs(code.hashCode() % 89999)))
                .email(code.toLowerCase() + "@gazellesalon.in")
                .color(color)
                .commissionPercent(BigDecimal.valueOf(commission))
                .branch(branch)
                .weeklyOffDays(new LinkedHashSet<>(offDays))
                .skills(skills)
                .build();
    }

    private List<Customer> seedCustomers(Branch branch) {
        List<Customer> customers = new ArrayList<>();
        customers.add(customer("Janvi", "Darayani", "9850995383", branch, 14));
        customers.add(customer("Deeksha", "Gulati", "8551010445", branch, 9));
        customers.add(customer("Dina", "Vallicha", "9371426713", branch, 6));
        customers.add(customer("Ekta", "Sharma", "7804025286", branch, 21));
        customers.add(customer("Meghana", "K", "9860147994", branch, 3));
        customers.add(customer("Neeta", "Ghate", "9223241220", branch, 11));
        customers.add(customer("Rakshitha", "Shetty", "9820635114", branch, 7));
        customers.add(customer("Shraddha", "Mishr", "9923336261", branch, 5));
        customers.add(customer("Smita", "Sharma", "9822037874", branch, 18));
        customers.add(customer("Fifi", "Khan", "7021164511", branch, 2));
        return customerRepository.saveAll(customers);
    }

    private Customer customer(String firstName, String lastName, String mobile, Branch branch, int visits) {
        return Customer.builder()
                .firstName(firstName)
                .lastName(lastName)
                .mobile(mobile)
                .email(firstName.toLowerCase() + "." + (lastName == null ? "" : lastName.toLowerCase()) + "@example.com")
                .gender("Female")
                .branch(branch)
                .totalVisits(visits)
                .build();
    }

    private void seedUsers(Branch kp, Branch baner) {
        userRepository.saveAll(List.of(
                User.builder()
                        .name("Suresh Patil")
                        .email("admin@salonsuite.app")
                        .passwordHash(passwordEncoder.encode("Admin@123"))
                        .role(Role.OWNER)
                        .avatarColor("#B68B4C")
                        .phone("+91 98220 11001")
                        .build(),
                User.builder()
                        .name("Priya Nair")
                        .email("manager@salonsuite.app")
                        .passwordHash(passwordEncoder.encode("Manager@123"))
                        .role(Role.MANAGER)
                        .branch(kp)
                        .avatarColor("#7A5BB5")
                        .phone("+91 98220 11002")
                        .build(),
                User.builder()
                        .name("Neha Joshi")
                        .email("reception@salonsuite.app")
                        .passwordHash(passwordEncoder.encode("Reception@123"))
                        .role(Role.RECEPTIONIST)
                        .branch(kp)
                        .avatarColor("#3D6FB4")
                        .phone("+91 98220 11003")
                        .build(),
                User.builder()
                        .name("Aarti Pawar")
                        .email("baner@salonsuite.app")
                        .passwordHash(passwordEncoder.encode("Manager@123"))
                        .role(Role.MANAGER)
                        .branch(baner)
                        .avatarColor("#2F7D6D")
                        .phone("+91 98220 11004")
                        .build()
        ));
    }

    private void seedHolidays(Branch kp, Branch baner, Branch viman, LocalDate today) {
        List<Holiday> holidays = new ArrayList<>();
        holidays.add(Holiday.builder().branch(kp).date(today.plusDays(21))
                .name("Salon maintenance day").description("Deep-clean and equipment servicing").build());
        holidays.add(Holiday.builder().branch(kp).date(today.plusDays(45))
                .name("Team training day").description("Colour and bridal techniques workshop").build());
        holidays.add(Holiday.builder().branch(baner).date(today.plusDays(21))
                .name("Salon maintenance day").build());
        holidays.add(Holiday.builder().branch(viman).date(today.plusDays(21))
                .name("Salon maintenance day").build());

        LocalDate christmas = LocalDate.of(today.getYear(), 12, 25);
        if (!christmas.equals(today) && christmas.isAfter(today)) {
            holidays.add(Holiday.builder().branch(kp).date(christmas).name("Christmas").build());
        }
        holidayRepository.saveAll(holidays);
    }

    private void seedAppointments(
            Branch branch, List<Employee> staff, List<SalonService> services,
            List<Customer> customers, LocalDate today) {

        Employee sunita = staff.get(0);
        Employee tanuja = staff.get(1);
        Employee shabana = staff.get(2);
        Employee anahita = staff.get(3);
        Employee tarsha = staff.get(4);
        Employee rajashree = staff.get(6);
        Employee amol = staff.get(7);
        Employee akshada = staff.get(8);

        List<Appointment> appointments = new ArrayList<>();
        int sequence = 1;
        appointments.add(appointment(branch, sunita, customers.get(0), today, 9, 0,
                AppointmentStatus.COMPLETED, List.of("Haircut & Styling"), services, "Repeat client — prefers layers.", sequence++));
        appointments.add(appointment(branch, tanuja, customers.get(9), today, 10, 0,
                AppointmentStatus.CONFIRMED, List.of("Head Massage", "Clean-up"), services, "Massage head + face scrub.", sequence++));
        appointments.add(appointment(branch, sunita, customers.get(0), today, 11, 30,
                AppointmentStatus.BOOKED, List.of("Haircut & Styling", "Blow Dry & Ironing"), services, null, sequence++));
        appointments.add(appointment(branch, shabana, customers.get(1), today, 12, 0,
                AppointmentStatus.CONFIRMED, List.of("Global Hair Colour"), services, "Wants a warmer brown tone.", sequence++));
        appointments.add(appointment(branch, anahita, customers.get(5), today, 13, 0,
                AppointmentStatus.BOOKED, List.of("Hydra Glow Facial"), services, "Sensitive skin — mild products.", sequence++));
        appointments.add(appointment(branch, tarsha, customers.get(8), today, 15, 0,
                AppointmentStatus.BOOKED, List.of("Manicure", "Pedicure"), services, null, sequence++));
        appointments.add(appointment(branch, akshada, customers.get(4), today, 17, 30,
                AppointmentStatus.BOOKED, List.of("Hair Spa"), services, null, sequence++));
        appointments.add(appointment(branch, rajashree, customers.get(7), today, 16, 30,
                AppointmentStatus.BOOKED, List.of("Party Makeup"), services, "Reception at 8 pm.", sequence++));
        appointments.add(appointment(branch, amol, null, today, 18, 0,
                AppointmentStatus.BOOKED, List.of("Men's Haircut", "Beard Shaping"), services, "Walk-in guest.", sequence++));
        appointments.add(appointment(branch, shabana, customers.get(2), today, 15, 0,
                AppointmentStatus.CANCELLED, List.of("Balayage / Highlights"), services, "Client rescheduled to next week.", sequence));

        appointmentRepository.saveAll(appointments);
    }

    private Appointment appointment(
            Branch branch, Employee employee, Customer customer, LocalDate date, int hour, int minute,
            AppointmentStatus status, List<String> serviceNames, List<SalonService> allServices, String notes,
            int sequence) {

        List<SalonService> picked = serviceNames.stream()
                .map(name -> allServices.stream().filter(s -> s.getName().equals(name)).findFirst().orElseThrow())
                .toList();

        int duration = picked.stream().mapToInt(SalonService::getDurationMinutes).sum();
        LocalDateTime start = date.atTime(LocalTime.of(hour, minute));
        BigDecimal total = picked.stream().map(SalonService::getPrice).reduce(BigDecimal.ZERO, BigDecimal::add);

        Appointment appointment = Appointment.builder()
                .code("APT-SEED-" + String.format("%03d", sequence))
                .branch(branch)
                .employee(employee)
                .customer(customer)
                .guestName(customer == null ? "Walk-in guest" : null)
                .startAt(start)
                .endAt(start.plusMinutes(duration))
                .status(status)
                .source(customer == null ? AppointmentSource.WALK_IN : AppointmentSource.PHONE)
                .notes(notes)
                .totalAmount(total)
                .discount(BigDecimal.ZERO)
                .createdBy("Neha Joshi")
                .build();

        picked.forEach(service -> appointment.addItem(AppointmentItem.builder()
                .service(service)
                .serviceName(service.getName())
                .price(service.getPrice())
                .durationMinutes(service.getDurationMinutes())
                .build()));

        return appointment;
    }
}
