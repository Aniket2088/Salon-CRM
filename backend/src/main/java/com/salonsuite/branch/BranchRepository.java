package com.salonsuite.branch;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BranchRepository extends JpaRepository<Branch, Long> {

    List<Branch> findAllByActiveTrueOrderByIdAsc();

    Optional<Branch> findByCode(String code);
}
