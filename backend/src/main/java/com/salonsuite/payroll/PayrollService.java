package com.salonsuite.payroll;

import com.salonsuite.appointment.Appointment;
import com.salonsuite.appointment.AppointmentMapper;
import com.salonsuite.common.exception.ApiException;
import com.salonsuite.employee.Employee;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PayrollService {

    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final PayrollStore store;
    private final ZoneId zone = ZoneId.of("Asia/Kolkata");

    public PayrollService(PayrollStore store) {
        this.store = store;
    }

    // ---- Salary details ----

    @Transactional(readOnly = true)
    public List<PayrollDtos.SalaryRow> salaries(Long branchId) {
        return store.staff(branchId).stream()
                .map(e -> toSalaryRow(e, store.salary(e.getId()).orElse(null)))
                .toList();
    }

    public PayrollDtos.SalaryRow saveSalary(Long branchId, Long employeeId, PayrollDtos.SalaryRequest r) {
        Employee employee = member(branchId, employeeId);
        SalaryStructure salary = store.salary(employeeId).orElseGet(() -> {
            SalaryStructure created = new SalaryStructure();
            created.setEmployee(employee);
            return created;
        });
        salary.setBasic(money(r.basic()));
        salary.setHra(money(r.hra()));
        salary.setAllowances(money(r.allowances()));
        salary.setPf(money(r.pf()));
        salary.setEsi(money(r.esi()));
        salary.setProfessionalTax(money(r.professionalTax()));
        salary.setBankName(clean(r.bankName()));
        salary.setAccountNumber(clean(r.accountNumber()));
        salary.setIfsc(r.ifsc() == null ? null : clean(r.ifsc().toUpperCase()));
        employee.setCommissionPercent(money(r.commissionPercent()));
        if (salary.getId() == null) {
            store.add(salary);
        }
        return toSalaryRow(employee, salary);
    }

    // ---- Attendance ----

    @Transactional(readOnly = true)
    public List<PayrollDtos.AttendanceRow> attendance(Long branchId, LocalDate date) {
        return store.staff(branchId).stream()
                .map(e -> new PayrollDtos.AttendanceRow(
                        e.getId(), e.getName(), e.getCode(),
                        e.getWeeklyOffDays().contains(date.getDayOfWeek()),
                        store.locked(e.getId(), YearMonth.from(date)),
                        store.attendance(e.getId(), date, date).stream()
                                .findFirst().map(Attendance::getStatus).orElse(null)))
                .toList();
    }

    public List<PayrollDtos.AttendanceRow> saveAttendance(
            Long branchId, LocalDate date, List<PayrollDtos.AttendanceMark> marks) {
        if (date.isAfter(LocalDate.now(zone))) {
            throw ApiException.badRequest("Attendance cannot be marked for a future date.");
        }
        for (PayrollDtos.AttendanceMark mark : marks) {
            Employee employee = member(branchId, mark.employeeId());
            Attendance existing = store.attendance(employee.getId(), date, date).stream().findFirst().orElse(null);
            if ((existing == null ? null : existing.getStatus()) == mark.status()) {
                continue;
            }
            if (store.locked(employee.getId(), YearMonth.from(date))) {
                throw ApiException.conflict("Salary for " + employee.getName() + " is already finalized for this month.");
            }
            if (mark.status() == null) {
                store.remove(existing);
            } else if (existing != null) {
                existing.setStatus(mark.status());
            } else {
                Attendance created = new Attendance();
                created.setEmployee(employee);
                created.setWorkDate(date);
                created.setStatus(mark.status());
                store.add(created);
            }
        }
        store.flush();
        return attendance(branchId, date);
    }

    // ---- Attendance deduction ----

    @Transactional(readOnly = true)
    public PayrollDtos.DeductionReport deductions(Long branchId, YearMonth month) {
        DeductionRule rule = ruleFor(branchId);
        List<PayrollDtos.DeductionRow> rows = store.staff(branchId).stream()
                .map(e -> deduction(e, month, rule,
                        store.salary(e.getId()).map(this::fixedPay).orElse(ZERO)))
                .toList();
        return new PayrollDtos.DeductionReport(
                new PayrollDtos.Rule(rule.getDayDivisor(), rule.getAbsentFactor(), rule.getHalfDayFactor()), rows);
    }

    public PayrollDtos.DeductionReport saveRule(Long branchId, YearMonth month, PayrollDtos.Rule r) {
        DeductionRule rule = ruleFor(branchId);
        rule.setDayDivisor(r.dayDivisor());
        rule.setAbsentFactor(r.absentFactor());
        rule.setHalfDayFactor(r.halfDayFactor());
        if (rule.getId() == null) {
            store.add(rule);
        }
        store.flush();
        return deductions(branchId, month);
    }

    // ---- Loans ----

    @Transactional(readOnly = true)
    public List<PayrollDtos.LoanRow> loans(Long branchId) {
        return store.branchLoans(branchId).stream().map(this::toLoanRow).toList();
    }

    public PayrollDtos.LoanRow addLoan(Long branchId, PayrollDtos.LoanRequest r) {
        if (r.emi().compareTo(r.principal()) > 0) {
            throw ApiException.badRequest("EMI cannot be more than the loan amount.");
        }
        Loan loan = new Loan();
        loan.setEmployee(member(branchId, r.employeeId()));
        loan.setPrincipal(money(r.principal()));
        loan.setBalance(money(r.principal()));
        loan.setEmi(money(r.emi()));
        loan.setStartMonth(r.startMonth());
        loan.setNote(clean(r.note()));
        store.add(loan);
        return toLoanRow(loan);
    }

    /** Stops further recovery. The unpaid balance stays on record. */
    public PayrollDtos.LoanRow closeLoan(Long branchId, Long loanId) {
        Loan loan = store.loan(loanId).orElseThrow(() -> ApiException.notFound("Loan not found."));
        member(branchId, loan.getEmployee().getId());
        loan.setClosed(true);
        return toLoanRow(loan);
    }

    // ---- Commission ----

    @Transactional(readOnly = true)
    public List<PayrollDtos.CommissionRow> commissions(Long branchId, YearMonth month) {
        return store.commissions(branchId, month).stream()
                .map(c -> new PayrollDtos.CommissionRow(
                        c.getEmployee().getId(), c.getEmployee().getName(), c.getBills(),
                        c.getRevenue(), c.getRatePercent(), c.getAmount()))
                .toList();
    }

    /** Commission is the employee's percentage of completed bill value after discount. */
    public List<PayrollDtos.CommissionRow> processCommissions(Long branchId, YearMonth month) {
        requireStarted(month);
        for (CommissionRecord old : store.commissions(branchId, month)) {
            if (!store.locked(old.getEmployee().getId(), month)) {
                store.remove(old);
            }
        }
        store.flush();

        Map<Employee, List<Appointment>> byEmployee = store.bills(branchId, month).stream()
                .collect(Collectors.groupingBy(Appointment::getEmployee, LinkedHashMap::new, Collectors.toList()));

        byEmployee.forEach((employee, bills) -> {
            if (store.locked(employee.getId(), month)) {
                return;
            }
            BigDecimal revenue = bills.stream().map(this::net).reduce(ZERO, BigDecimal::add);
            BigDecimal rate = employee.getCommissionPercent() == null ? ZERO : employee.getCommissionPercent();
            CommissionRecord record = new CommissionRecord();
            record.setEmployee(employee);
            record.setBranchId(branchId);
            record.setPayMonth(month.toString());
            record.setBills(bills.size());
            record.setRevenue(money(revenue));
            record.setRatePercent(money(rate));
            record.setAmount(revenue.multiply(rate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));
            store.add(record);
        });
        store.flush();
        return commissions(branchId, month);
    }

    // ---- Payroll ----

    @Transactional(readOnly = true)
    public List<PayrollDtos.PayslipRow> payslips(Long branchId, YearMonth month) {
        return store.payslips(branchId, month).stream().map(this::toPayslipRow).toList();
    }

    /** Creates or refreshes draft payslips. Finalized payslips are never touched. */
    public PayrollDtos.ProcessResult process(Long branchId, YearMonth month) {
        requireStarted(month);
        List<String> warnings = new ArrayList<>();
        for (Employee employee : store.staff(branchId)) {
            Payslip old = store.payslip(employee.getId(), month).orElse(null);
            if (old != null && old.getStatus() != Payslip.Status.DRAFT) {
                continue;
            }
            if (old != null) {
                store.remove(old);
                store.flush();
            }
            SalaryStructure salary = store.salary(employee.getId()).orElse(null);
            if (salary == null) {
                warnings.add(employee.getName() + ": skipped, salary details are not set.");
                continue;
            }
            Payslip slip = calculate(branchId, employee, salary, month);
            if (slip.getNetPay().signum() < 0) {
                warnings.add(employee.getName() + ": skipped, deductions are more than earnings.");
                continue;
            }
            if (store.employeeCommissions(employee.getId(), month).isEmpty()
                    && hasBills(branchId, employee, month)) {
                warnings.add(employee.getName() + ": has completed bills but commission is not processed.");
            }
            store.add(slip);
        }
        store.flush();
        return new PayrollDtos.ProcessResult(payslips(branchId, month), warnings);
    }

    /** Locks the drafts and recovers loan instalments. */
    public List<PayrollDtos.PayslipRow> finalizeMonth(Long branchId, YearMonth month) {
        List<Payslip> drafts = store.payslips(branchId, month).stream()
                .filter(p -> p.getStatus() == Payslip.Status.DRAFT)
                .toList();
        if (drafts.isEmpty()) {
            throw ApiException.badRequest("There are no draft payslips to finalize.");
        }
        for (Payslip draft : drafts) {
            Employee employee = draft.getEmployee();
            SalaryStructure salary = store.salary(employee.getId()).orElse(null);
            if (salary == null || !employee.getBranch().getId().equals(branchId)
                    || !sameAmounts(draft, calculate(branchId, employee, salary, month))) {
                throw ApiException.conflict("Data for " + employee.getName()
                        + " changed after processing. Process payroll again.");
            }
            draft.getLoanRecoveries().forEach((loanId, amount) -> {
                Loan loan = store.loan(loanId).orElseThrow(() -> ApiException.notFound("Loan not found."));
                loan.setBalance(loan.getBalance().subtract(amount));
                if (loan.getBalance().signum() <= 0) {
                    loan.setClosed(true);
                }
            });
            draft.setStatus(Payslip.Status.FINALIZED);
            store.flush();
        }
        return payslips(branchId, month);
    }

    public List<PayrollDtos.PayslipRow> markPaid(Long branchId, YearMonth month) {
        List<Payslip> ready = store.payslips(branchId, month).stream()
                .filter(p -> p.getStatus() == Payslip.Status.FINALIZED)
                .toList();
        if (ready.isEmpty()) {
            throw ApiException.badRequest("Finalize the payroll before marking it paid.");
        }
        ready.forEach(p -> p.setStatus(Payslip.Status.PAID));
        store.flush();
        return payslips(branchId, month);
    }

    // ---- Monthly bill report ----

    @Transactional(readOnly = true)
    public List<PayrollDtos.BillRow> bills(Long branchId, YearMonth month) {
        return store.bills(branchId, month).stream()
                .map(a -> {
                    var visit = AppointmentMapper.toResponse(a);
                    return new PayrollDtos.BillRow(
                            a.getId(), a.getCode(), a.getStartAt(), visit.customerName(), visit.employeeName(),
                            visit.items().stream().map(i -> i.name()).collect(Collectors.joining(", ")),
                            visit.totalAmount(), visit.discount(), visit.payable());
                })
                .toList();
    }

    // ---- Calculation ----

    /**
     * Net = basic + HRA + allowances + commission
     *       - attendance deduction - PF - ESI - professional tax - loan instalments.
     * Loan recovery is reduced if needed so that net pay never goes below zero because of it.
     */
    private Payslip calculate(Long branchId, Employee employee, SalaryStructure s, YearMonth month) {
        PayrollDtos.DeductionRow missed = deduction(employee, month, ruleFor(branchId), fixedPay(s));
        BigDecimal commission = store.employeeCommissions(employee.getId(), month).stream()
                .map(CommissionRecord::getAmount).reduce(ZERO, BigDecimal::add);
        BigDecimal beforeLoans = fixedPay(s).add(commission)
                .subtract(missed.amount())
                .subtract(s.getPf()).subtract(s.getEsi()).subtract(s.getProfessionalTax());

        Payslip slip = new Payslip();
        BigDecimal available = beforeLoans.max(ZERO);
        BigDecimal recovered = ZERO;
        for (Loan loan : store.openLoans(employee.getId(), month)) {
            BigDecimal amount = loan.getEmi().min(loan.getBalance()).min(available);
            if (amount.signum() > 0) {
                slip.getLoanRecoveries().put(loan.getId(), money(amount));
                available = available.subtract(amount);
                recovered = recovered.add(amount);
            }
        }
        slip.setEmployee(employee);
        slip.setBranchId(branchId);
        slip.setPayMonth(month.toString());
        slip.setDeductionDays(missed.deductionDays());
        slip.setBasic(s.getBasic());
        slip.setHra(s.getHra());
        slip.setAllowances(s.getAllowances());
        slip.setCommission(money(commission));
        slip.setAttendanceDeduction(missed.amount());
        slip.setPf(s.getPf());
        slip.setEsi(s.getEsi());
        slip.setProfessionalTax(s.getProfessionalTax());
        slip.setLoanDeduction(money(recovered));
        slip.setNetPay(money(beforeLoans.subtract(recovered)));
        slip.setBankName(s.getBankName());
        slip.setAccountNumber(s.getAccountNumber());
        slip.setIfsc(s.getIfsc());
        return slip;
    }

    private PayrollDtos.DeductionRow deduction(
            Employee employee, YearMonth month, DeductionRule rule, BigDecimal monthlyPay) {
        Map<Attendance.Status, Long> counts = store
                .attendance(employee.getId(), month.atDay(1), month.atEndOfMonth()).stream()
                .collect(Collectors.groupingBy(Attendance::getStatus, Collectors.counting()));
        long present = counts.getOrDefault(Attendance.Status.PRESENT, 0L);
        long half = counts.getOrDefault(Attendance.Status.HALF_DAY, 0L);
        long absent = counts.getOrDefault(Attendance.Status.ABSENT, 0L);
        long paid = counts.getOrDefault(Attendance.Status.PAID_LEAVE, 0L);
        long unpaid = counts.getOrDefault(Attendance.Status.UNPAID_LEAVE, 0L);

        BigDecimal days = rule.getAbsentFactor().multiply(BigDecimal.valueOf(absent))
                .add(rule.getHalfDayFactor().multiply(BigDecimal.valueOf(half)))
                .add(BigDecimal.valueOf(unpaid));
        int divisor = rule.getDayDivisor() == 0 ? month.lengthOfMonth() : rule.getDayDivisor();
        // Multiply before dividing so rounding happens once. Never deduct more than the fixed pay.
        BigDecimal amount = monthlyPay.multiply(days)
                .divide(BigDecimal.valueOf(divisor), 2, RoundingMode.HALF_UP)
                .min(monthlyPay);
        return new PayrollDtos.DeductionRow(employee.getId(), employee.getName(),
                present, half, absent, paid, unpaid, money(days), money(amount));
    }

    private boolean sameAmounts(Payslip a, Payslip b) {
        return a.getBasic().compareTo(b.getBasic()) == 0
                && a.getHra().compareTo(b.getHra()) == 0
                && a.getAllowances().compareTo(b.getAllowances()) == 0
                && a.getCommission().compareTo(b.getCommission()) == 0
                && a.getAttendanceDeduction().compareTo(b.getAttendanceDeduction()) == 0
                && a.getPf().compareTo(b.getPf()) == 0
                && a.getEsi().compareTo(b.getEsi()) == 0
                && a.getProfessionalTax().compareTo(b.getProfessionalTax()) == 0
                && a.getLoanDeduction().compareTo(b.getLoanDeduction()) == 0
                && a.getNetPay().compareTo(b.getNetPay()) == 0;
    }

    private boolean hasBills(Long branchId, Employee employee, YearMonth month) {
        return store.bills(branchId, month).stream()
                .anyMatch(a -> a.getEmployee().getId().equals(employee.getId()));
    }

    private DeductionRule ruleFor(Long branchId) {
        return store.rule(branchId).orElseGet(() -> {
            DeductionRule rule = new DeductionRule();
            rule.setBranchId(branchId);
            return rule;
        });
    }

    private Employee member(Long branchId, Long employeeId) {
        Employee employee = store.employee(employeeId)
                .orElseThrow(() -> ApiException.notFound("Team member not found."));
        if (!employee.getBranch().getId().equals(branchId)) {
            throw ApiException.notFound("Team member not found in this branch.");
        }
        return employee;
    }

    private void requireStarted(YearMonth month) {
        if (month.isAfter(YearMonth.now(zone))) {
            throw ApiException.badRequest("A future month cannot be processed.");
        }
    }

    private BigDecimal fixedPay(SalaryStructure s) {
        return s.getBasic().add(s.getHra()).add(s.getAllowances());
    }

    private BigDecimal net(Appointment a) {
        return a.getTotalAmount().subtract(a.getDiscount() == null ? ZERO : a.getDiscount());
    }

    private static BigDecimal money(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private PayrollDtos.SalaryRow toSalaryRow(Employee e, SalaryStructure s) {
        boolean set = s != null;
        return new PayrollDtos.SalaryRow(
                e.getId(), e.getName(), e.getCode(), e.getDesignation(), set,
                set ? s.getBasic() : ZERO, set ? s.getHra() : ZERO, set ? s.getAllowances() : ZERO,
                set ? s.getPf() : ZERO, set ? s.getEsi() : ZERO, set ? s.getProfessionalTax() : ZERO,
                e.getCommissionPercent() == null ? ZERO : e.getCommissionPercent(),
                set ? s.getBankName() : null, set ? s.getAccountNumber() : null, set ? s.getIfsc() : null);
    }

    private PayrollDtos.LoanRow toLoanRow(Loan l) {
        return new PayrollDtos.LoanRow(l.getId(), l.getEmployee().getId(), l.getEmployee().getName(),
                l.getPrincipal(), l.getEmi(), l.getBalance(), l.getStartMonth(), l.isClosed(), l.getNote());
    }

    private PayrollDtos.PayslipRow toPayslipRow(Payslip p) {
        BigDecimal gross = p.getBasic().add(p.getHra()).add(p.getAllowances()).add(p.getCommission());
        Employee e = p.getEmployee();
        return new PayrollDtos.PayslipRow(
                p.getId(), e.getId(), e.getName(), e.getCode(), e.getDesignation(), p.getPayMonth(),
                p.getStatus(), p.getDeductionDays(),
                p.getBasic(), p.getHra(), p.getAllowances(), p.getCommission(), gross,
                p.getAttendanceDeduction(), p.getPf(), p.getEsi(), p.getProfessionalTax(),
                p.getLoanDeduction(), gross.subtract(p.getNetPay()), p.getNetPay(),
                p.getBankName(), p.getAccountNumber(), p.getIfsc(), Map.copyOf(p.getLoanRecoveries()));
    }
}