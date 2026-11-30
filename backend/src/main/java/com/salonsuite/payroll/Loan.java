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
@Table(name = "employee_loans")
@Getter
@Setter
public class Loan extends BaseEntity {

    @Version
    private Long version;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal principal;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal emi;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal balance;

    /** First salary month for recovery, as yyyy-MM. */
    @Column(nullable = false, length = 7)
    private String startMonth;

    @Column(nullable = false)
    private boolean closed = false;

    private String note;
}