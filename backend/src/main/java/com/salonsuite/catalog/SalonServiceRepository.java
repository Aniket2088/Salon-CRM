package com.salonsuite.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalonServiceRepository extends JpaRepository<SalonService, Long> {

    List<SalonService> findAllByActiveTrueOrderByCategoryAscNameAsc();

    List<SalonService> findAllByOrderByCategoryAscNameAsc();
}
