package com.salonsuite.employee;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    List<Employee> findAllByActiveTrueOrderByNameAsc();

    List<Employee> findByBranchIdAndActiveTrueOrderByNameAsc(Long branchId);

    List<Employee> findByBranchIdOrderByNameAsc(Long branchId);

    Optional<Employee> findByCode(String code);

    @Query("select count(e) from Employee e where e.branch.id = :branchId and e.active = true")
    long countActiveByBranch(@Param("branchId") Long branchId);
}
