package com.salonsuite.schedule;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HolidayRepository extends JpaRepository<Holiday, Long> {

    List<Holiday> findByBranchIdAndDateBetweenOrderByDateAsc(Long branchId, LocalDate from, LocalDate to);

    List<Holiday> findByBranchIdOrderByDateAsc(Long branchId);

    boolean existsByBranchIdAndDate(Long branchId, LocalDate date);

    void deleteByBranchIdAndDate(Long branchId, LocalDate date);
}
