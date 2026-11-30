package com.salonsuite.branch;

import com.salonsuite.employee.EmployeeRepository;
import com.salonsuite.security.AppUserDetails;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/branches")
public class BranchController {

    private final BranchRepository branchRepository;
    private final EmployeeRepository employeeRepository;

    public BranchController(BranchRepository branchRepository, EmployeeRepository employeeRepository) {
        this.branchRepository = branchRepository;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping
    public List<BranchResponse> list(@AuthenticationPrincipal AppUserDetails principal) {
        Long scope = principal.getUser().getBranch() == null
                ? null
                : principal.getUser().getBranch().getId();
        return branchRepository.findAllByActiveTrueOrderByIdAsc().stream()
                .filter(branch -> scope == null || branch.getId().equals(scope))
                .map(this::toResponse)
                .toList();
    }

    private BranchResponse toResponse(Branch branch) {
        return new BranchResponse(
                branch.getId(),
                branch.getName(),
                branch.getCode(),
                branch.getAddress(),
                branch.getCity(),
                branch.getPhone(),
                branch.getEmail(),
                branch.getOpeningTime(),
                branch.getClosingTime(),
                branch.getSlotMinutes(),
                Set.copyOf(branch.getWeeklyOffDays()),
                employeeRepository.countActiveByBranch(branch.getId())
        );
    }

    public record BranchResponse(
            Long id,
            String name,
            String code,
            String address,
            String city,
            String phone,
            String email,
            LocalTime openingTime,
            LocalTime closingTime,
            int slotMinutes,
            Set<DayOfWeek> weeklyOffDays,
            long staffCount
    ) {
    }
}
