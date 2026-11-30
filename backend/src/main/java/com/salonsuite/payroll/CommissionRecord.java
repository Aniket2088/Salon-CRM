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

/** Commission earned by one employee at one branch in one month. */
@Entity
@Table(name = "commission_records",
        uniqueConstraints = @UniqueConstraint(columnNames = {"employee_id", "branch_id", "pay_month"}))
@Getter
@Setter
public class CommissionRecord extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(name = "branch_id", nullable = false)
    private Long branchId;

    @Column(name = "pay_month", nullable = false, length = 7)
    private String payMonth;

    @Column(nullable = false)
    private int bills;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal revenue;
    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal ratePercent;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;
}