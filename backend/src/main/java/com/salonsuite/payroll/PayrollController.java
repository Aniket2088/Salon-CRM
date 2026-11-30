package com.salonsuite.payroll;

import com.salonsuite.common.exception.ApiException;
import com.salonsuite.security.AppUserDetails;
import com.salonsuite.security.BranchAccess;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Payroll is limited to managers and above, and always to one branch. */
@RestController
@RequestMapping("/api/payroll")
@PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
public class PayrollController {

    private final PayrollService payroll;
    private final BranchAccess branchAccess;

    public PayrollController(PayrollService payroll, BranchAccess branchAccess) {
        this.payroll = payroll;
        this.branchAccess = branchAccess;
    }

    @GetMapping("/salaries")
    public List<PayrollDtos.SalaryRow> salaries(
            @RequestParam Long branchId, @AuthenticationPrincipal AppUserDetails user) {
        return payroll.salaries(check(user, branchId));
    }

    @PutMapping("/salaries/{employeeId}")
    public PayrollDtos.SalaryRow saveSalary(
            @PathVariable Long employeeId, @RequestParam Long branchId,
            @Valid @RequestBody PayrollDtos.SalaryRequest request,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.saveSalary(check(user, branchId), employeeId, request);
    }

    @GetMapping("/attendance")
    public List<PayrollDtos.AttendanceRow> attendance(
            @RequestParam Long branchId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.attendance(check(user, branchId), date);
    }

    @PutMapping("/attendance")
    public List<PayrollDtos.AttendanceRow> saveAttendance(
            @RequestParam Long branchId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody PayrollDtos.AttendanceRequest request,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.saveAttendance(check(user, branchId), date, request.marks());
    }

    @GetMapping("/deductions")
    public PayrollDtos.DeductionReport deductions(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.deductions(check(user, branchId), parse(month));
    }

    @PutMapping("/deductions/rule")
    public PayrollDtos.DeductionReport saveRule(
            @RequestParam Long branchId, @RequestParam String month,
            @Valid @RequestBody PayrollDtos.Rule rule,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.saveRule(check(user, branchId), parse(month), rule);
    }

    @GetMapping("/loans")
    public List<PayrollDtos.LoanRow> loans(
            @RequestParam Long branchId, @AuthenticationPrincipal AppUserDetails user) {
        return payroll.loans(check(user, branchId));
    }

    @PostMapping("/loans")
    public PayrollDtos.LoanRow addLoan(
            @RequestParam Long branchId, @Valid @RequestBody PayrollDtos.LoanRequest request,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.addLoan(check(user, branchId), request);
    }

    @PostMapping("/loans/{loanId}/close")
    public PayrollDtos.LoanRow closeLoan(
            @PathVariable Long loanId, @RequestParam Long branchId,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.closeLoan(check(user, branchId), loanId);
    }

    @GetMapping("/commissions")
    public List<PayrollDtos.CommissionRow> commissions(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.commissions(check(user, branchId), parse(month));
    }

    @PostMapping("/commissions/process")
    public List<PayrollDtos.CommissionRow> processCommissions(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.processCommissions(check(user, branchId), parse(month));
    }

    @GetMapping("/payslips")
    public List<PayrollDtos.PayslipRow> payslips(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.payslips(check(user, branchId), parse(month));
    }

    @PostMapping("/payslips/process")
    public PayrollDtos.ProcessResult process(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.process(check(user, branchId), parse(month));
    }

    @PostMapping("/payslips/finalize")
    public List<PayrollDtos.PayslipRow> finalizeMonth(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.finalizeMonth(check(user, branchId), parse(month));
    }

    @PostMapping("/payslips/pay")
    public List<PayrollDtos.PayslipRow> markPaid(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.markPaid(check(user, branchId), parse(month));
    }

    @GetMapping("/bills")
    public List<PayrollDtos.BillRow> bills(
            @RequestParam Long branchId, @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails user) {
        return payroll.bills(check(user, branchId), parse(month));
    }

    private Long check(AppUserDetails principal, Long branchId) {
        branchAccess.require(principal.getUser(), branchId);
        return branchId;
    }

    private YearMonth parse(String month) {
        try {
            return YearMonth.parse(month);
        } catch (DateTimeParseException ex) {
            throw ApiException.badRequest("Month must look like 2026-11.");
        }
    }
}