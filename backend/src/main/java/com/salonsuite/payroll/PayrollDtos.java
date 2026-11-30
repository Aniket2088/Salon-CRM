package com.salonsuite.payroll;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public final class PayrollDtos {

    private PayrollDtos() {
    }

    public record SalaryRequest(
            @NotNull @DecimalMin("0") BigDecimal basic,
            @NotNull @DecimalMin("0") BigDecimal hra,
            @NotNull @DecimalMin("0") BigDecimal allowances,
            @NotNull @DecimalMin("0") BigDecimal pf,
            @NotNull @DecimalMin("0") BigDecimal esi,
            @NotNull @DecimalMin("0") BigDecimal professionalTax,
            @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal commissionPercent,
            @Size(max = 80) String bankName,
            @Size(max = 30) String accountNumber,
            @Size(max = 15) String ifsc
    ) {
    }

    public record SalaryRow(
            Long employeeId, String name, String code, String designation, boolean configured,
            BigDecimal basic, BigDecimal hra, BigDecimal allowances,
            BigDecimal pf, BigDecimal esi, BigDecimal professionalTax,
            BigDecimal commissionPercent, String bankName, String accountNumber, String ifsc
    ) {
    }

    public record AttendanceRow(Long employeeId, String name, String code, boolean weeklyOff, boolean locked,
                                Attendance.Status status) {
    }

    /** A null status clears the mark. */
    public record AttendanceMark(@NotNull Long employeeId, Attendance.Status status) {
    }

    public record AttendanceRequest(@NotNull List<AttendanceMark> marks) {
    }

    public record Rule(
            @Min(0) @Max(31) int dayDivisor,
            @NotNull @DecimalMin("0") @DecimalMax("3") BigDecimal absentFactor,
            @NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal halfDayFactor
    ) {
    }

    public record DeductionRow(
            Long employeeId, String name, long present, long halfDays, long absent,
            long paidLeave, long unpaidLeave, BigDecimal deductionDays, BigDecimal amount
    ) {
    }

    public record DeductionReport(Rule rule, List<DeductionRow> rows) {
    }

    public record LoanRequest(
            @NotNull Long employeeId,
            @NotNull @DecimalMin("1") BigDecimal principal,
            @NotNull @DecimalMin("1") BigDecimal emi,
            @NotNull @Pattern(regexp = "\\d{4}-(0[1-9]|1[0-2])", message = "Use yyyy-MM") String startMonth,
            @Size(max = 200) String note
    ) {
    }

    public record LoanRow(
            Long id, Long employeeId, String employeeName, BigDecimal principal, BigDecimal emi,
            BigDecimal balance, String startMonth, boolean closed, String note
    ) {
    }

    public record CommissionRow(
            Long employeeId, String name, int bills, BigDecimal revenue,
            BigDecimal ratePercent, BigDecimal amount
    ) {
    }

    public record PayslipRow(
            Long id, Long employeeId, String name, String code, String designation, String payMonth,
            Payslip.Status status, BigDecimal deductionDays,
            BigDecimal basic, BigDecimal hra, BigDecimal allowances, BigDecimal commission, BigDecimal gross,
            BigDecimal attendanceDeduction, BigDecimal pf, BigDecimal esi, BigDecimal professionalTax,
            BigDecimal loanDeduction, BigDecimal totalDeductions, BigDecimal netPay,
            String bankName, String accountNumber, String ifsc, Map<Long, BigDecimal> loanRecoveries
    ) {
    }

    public record ProcessResult(List<PayslipRow> payslips, List<String> warnings) {
    }

    public record BillRow(
            Long id, String code, LocalDateTime date, String client, String stylist, String services,
            BigDecimal gross, BigDecimal discount, BigDecimal net
    ) {
    }
}