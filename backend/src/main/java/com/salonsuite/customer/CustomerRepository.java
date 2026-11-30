package com.salonsuite.customer;

import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    @Query("""
            select c from Customer c
            where c.active = true
              and (:branchId is null or c.branch.id = :branchId)
              and (
                lower(concat(coalesce(c.firstName, ''), ' ', coalesce(c.lastName, ''))) like lower(concat('%', :q, '%'))
                or c.mobile like concat('%', :q, '%')
                or lower(coalesce(c.email, '')) like lower(concat('%', :q, '%'))
              )
            order by c.firstName asc, c.lastName asc
            """)
    List<Customer> search(@Param("q") String q, @Param("branchId") Long branchId, Pageable pageable);

    List<Customer> findTop8ByActiveTrueOrderByCreatedAtDesc();

    List<Customer> findTop20ByBranchIdAndActiveTrueOrderByCreatedAtDesc(Long branchId);

    boolean existsByMobile(String mobile);
}
