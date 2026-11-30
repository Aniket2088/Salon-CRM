package com.salonsuite.customer;

import java.util.List;
import java.util.Optional;
import org.springframework.data.repository.Repository;

/** Read-only queries for the Clients section. Every lookup is limited to one branch. */
public interface ClientRepository extends Repository<Customer, Long> {

    List<Customer> findByBranchIdAndActiveTrueOrderByFirstNameAscLastNameAsc(Long branchId);

    Optional<Customer> findByIdAndBranchIdAndActiveTrue(Long id, Long branchId);
}