package com.salonsuite.employee;

import com.salonsuite.branch.Branch;
import com.salonsuite.branch.BranchRepository;
import com.salonsuite.catalog.SalonService;
import com.salonsuite.common.exception.ApiException;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final BranchRepository branchRepository;

    public EmployeeService(EmployeeRepository employeeRepository, BranchRepository branchRepository) {
        this.employeeRepository = employeeRepository;
        this.branchRepository = branchRepository;
    }

    @Transactional(readOnly = true)
    public List<EmployeeResponse> list(Long branchId) {
        List<Employee> employees = branchId == null
                ? employeeRepository.findAllByActiveTrueOrderByNameAsc()
                : employeeRepository.findByBranchIdAndActiveTrueOrderByNameAsc(branchId);
        return employees.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public EmployeeResponse get(Long id) {
        return toResponse(find(id));
    }

    @Transactional
    public EmployeeResponse transferToBranch(Long id, Long branchId) {
        Employee employee = find(id);
        Branch branch = branchRepository.findById(branchId)
                .orElseThrow(() -> ApiException.notFound("Branch not found."));

        if (employee.getBranch().getId().equals(branch.getId())) {
            return toResponse(employee);
        }
        employee.setBranch(branch);
        return toResponse(employeeRepository.save(employee));
    }

    @Transactional
    public EmployeeResponse updateWeeklyOff(Long id, Set<DayOfWeek> days) {
        Employee employee = find(id);
        employee.setWeeklyOffDays(days == null ? new LinkedHashSet<>() : new LinkedHashSet<>(days));
        return toResponse(employeeRepository.save(employee));
    }

    @Transactional
    public EmployeeResponse update(Long id, UpdateEmployeeRequest request) {
        Employee employee = find(id);
        if (request.name() != null && !request.name().isBlank()) {
            employee.setName(request.name().trim());
        }
        if (request.designation() != null) {
            employee.setDesignation(request.designation());
        }
        if (request.phone() != null) {
            employee.setPhone(request.phone());
        }
        if (request.email() != null) {
            employee.setEmail(request.email());
        }
        if (request.color() != null) {
            employee.setColor(request.color());
        }
        if (request.commissionPercent() != null) {
            employee.setCommissionPercent(request.commissionPercent());
        }
        if (request.active() != null) {
            employee.setActive(request.active());
        }
        return toResponse(employeeRepository.save(employee));
    }

    private Employee find(Long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Team member not found."));
    }

    private EmployeeResponse toResponse(Employee employee) {
        Set<Long> serviceIds = employee.getSkills().stream()
                .map(SalonService::getId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        return new EmployeeResponse(
                employee.getId(),
                employee.getName(),
                employee.getCode(),
                employee.getDesignation(),
                employee.getPhone(),
                employee.getEmail(),
                employee.getColor(),
                employee.getCommissionPercent(),
                employee.isActive(),
                employee.getBranch().getId(),
                employee.getBranch().getName(),
                Set.copyOf(employee.getWeeklyOffDays()),
                serviceIds
        );
    }

    public record EmployeeResponse(
            Long id,
            String name,
            String code,
            String designation,
            String phone,
            String email,
            String color,
            BigDecimal commissionPercent,
            boolean active,
            Long branchId,
            String branchName,
            Set<DayOfWeek> weeklyOffDays,
            Set<Long> serviceIds
    ) {
    }

    public record UpdateEmployeeRequest(
            String name,
            String designation,
            String phone,
            String email,
            String color,
            BigDecimal commissionPercent,
            Boolean active
    ) {
    }
}
