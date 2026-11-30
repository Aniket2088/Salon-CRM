package com.salonsuite.customer;

import com.salonsuite.appointment.Appointment;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Service history and visit totals for clients, always filtered by branch. */
public interface ClientHistoryRepository extends Repository<Appointment, Long> {

    @Query("""
            select new com.salonsuite.customer.ClientVisitStats(
                a.customer.id, count(a), sum(a.totalAmount - a.discount), max(a.startAt))
            from Appointment a
            where a.branch.id = :branchId
              and a.customer.id is not null
              and a.status = com.salonsuite.appointment.AppointmentStatus.COMPLETED
            group by a.customer.id
            """)
    List<ClientVisitStats> visitStats(@Param("branchId") Long branchId);

    @Query("""
            select distinct a from Appointment a
            left join fetch a.items
            where a.customer.id = :customerId
              and a.branch.id = :branchId
            order by a.startAt desc
            """)
    List<Appointment> history(@Param("customerId") Long customerId, @Param("branchId") Long branchId);

    Optional<Appointment> findByIdAndCustomerIdAndBranchId(Long id, Long customerId, Long branchId);
}