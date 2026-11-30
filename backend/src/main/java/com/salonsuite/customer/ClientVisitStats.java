package com.salonsuite.customer;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Completed-visit totals for one client at one branch. */
public record ClientVisitStats(
        Long customerId,
        Long completedVisits,
        BigDecimal totalSpent,
        LocalDateTime lastVisitAt
) {
}