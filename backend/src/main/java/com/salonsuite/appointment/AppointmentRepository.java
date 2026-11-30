package com.salonsuite.appointment;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    Optional<Appointment> findByCode(String code);

    @Query("""
            select distinct a from Appointment a
            left join fetch a.items
            where a.branch.id = :branchId
              and a.startAt >= :from and a.startAt < :to
            order by a.startAt asc
            """)
    List<Appointment> findForRange(@Param("branchId") Long branchId,
                                   @Param("from") LocalDateTime from,
                                   @Param("to") LocalDateTime to);

    @Query("""
            select distinct a from Appointment a
            left join fetch a.items
            where a.startAt >= :from and a.startAt < :to
            order by a.startAt asc
            """)
    List<Appointment> findForRangeAllBranches(@Param("from") LocalDateTime from,
                                              @Param("to") LocalDateTime to);

    @Query("""
            select count(a) > 0 from Appointment a
            where a.employee.id = :employeeId
              and a.status not in (com.salonsuite.appointment.AppointmentStatus.CANCELLED,
                                   com.salonsuite.appointment.AppointmentStatus.NO_SHOW)
              and (:excludeId is null or a.id <> :excludeId)
              and a.startAt < :endAt
              and a.endAt > :startAt
            """)
    boolean existsOverlap(@Param("employeeId") Long employeeId,
                          @Param("startAt") LocalDateTime startAt,
                          @Param("endAt") LocalDateTime endAt,
                          @Param("excludeId") Long excludeId);

    @Query("""
            select a from Appointment a
            where a.employee.id = :employeeId
              and a.startAt >= :from and a.startAt < :to
              and a.status not in (com.salonsuite.appointment.AppointmentStatus.CANCELLED,
                                   com.salonsuite.appointment.AppointmentStatus.NO_SHOW)
            order by a.startAt asc
            """)
    List<Appointment> findForEmployee(@Param("employeeId") Long employeeId,
                                      @Param("from") LocalDateTime from,
                                      @Param("to") LocalDateTime to);

    long countByBranchIdAndStartAtBetween(Long branchId, LocalDateTime from, LocalDateTime to);
}
