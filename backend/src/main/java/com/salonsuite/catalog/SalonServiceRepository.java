package com.salonsuite.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SalonServiceRepository extends JpaRepository<SalonService, Long> {

    List<SalonService> findAllByActiveTrueOrderByCategoryAscNameAsc();

    List<SalonService> findAllByOrderByCategoryAscNameAsc();

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    /** How many appointment lines used this service (history we must never break). */
    @Query("select count(i) from AppointmentItem i where i.service.id = :serviceId")
    long countAppointmentUsage(@Param("serviceId") Long serviceId);

    /** How many team members are skilled for this service. */
    @Query(value = "select count(*) from employee_services where service_id = :serviceId", nativeQuery = true)
    long countStaffUsage(@Param("serviceId") Long serviceId);

    @Modifying
    @Query(value = "delete from employee_services where service_id = :serviceId", nativeQuery = true)
    void detachFromStaff(@Param("serviceId") Long serviceId);
}