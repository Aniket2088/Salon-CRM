package com.salonsuite.payroll;

import com.salonsuite.common.BaseEntity;
import com.salonsuite.employee.Employee;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "payslips", uniqueConstraints = @UniqueConstraint(columnNames = {"employee_id", "pay_month"}))
@Getter
@Setter
public class Payslip extends BaseEntity {

    public enum Status { DRAFT, FINALIZED, PAID }

    @Version
    private Long version;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "branch_id", nullable = false)
    private Long branchId;

    @Column(name = "pay_month", nullable = false, length = 7)
    private String payMonth;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.DRAFT;

    @Column(nullable = false, precision = 6, scale = 2)
    private BigDecimal deductionDays;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal basic;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal hra;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal allowances;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal commission;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal attendanceDeduction;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal pf;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal esi;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal professionalTax;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal loanDeduction;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal netPay;

    /** Bank details as they were when the payslip was processed. */
    private String bankName;
    private String accountNumber;
    private String ifsc;

    /** Loan id to the amount recovered through this payslip. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "payslip_loan_recoveries", joinColumns = @JoinColumn(name = "payslip_id"))
    @MapKeyColumn(name = "loan_id")
    @Column(name = "amount", nullable = false, precision = 12, scale = 2)
    private Map<Long, BigDecimal> loanRecoveries = new LinkedHashMap<>();
}