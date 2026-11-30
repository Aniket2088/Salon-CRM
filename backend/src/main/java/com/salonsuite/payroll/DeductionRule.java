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

/** How a branch turns missed days into a salary deduction. */
@Entity
@Table(name = "payroll_deduction_rules")
@Getter
@Setter
public class DeductionRule extends BaseEntity {

    @Column(nullable = false, unique = true)
    private Long branchId;

    /** Days used for the per-day rate. 0 means the calendar days of the month. */
    @Column(nullable = false)
    private int dayDivisor = 0;

    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal absentFactor = BigDecimal.ONE;

    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal halfDayFactor = new BigDecimal("0.50");
}