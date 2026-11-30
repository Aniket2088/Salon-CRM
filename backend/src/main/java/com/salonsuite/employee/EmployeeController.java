package com.salonsuite.employee;

import com.salonsuite.security.AppUserDetails;
import com.salonsuite.security.BranchAccess;
import java.time.DayOfWeek;
import java.util.List;
import java.util.Set;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {

    private final EmployeeService employeeService;
    private final BranchAccess branchAccess;

    public EmployeeController(EmployeeService employeeService, BranchAccess branchAccess) {
        this.employeeService = employeeService;
        this.branchAccess = branchAccess;
    }

    @GetMapping
    public List<EmployeeService.EmployeeResponse> list(
            @RequestParam(required = false) Long branchId,
            @AuthenticationPrincipal AppUserDetails principal) {
        Long scopedBranch = branchAccess.scope(principal.getUser(), branchId);
        return employeeService.list(scopedBranch);
    }

    @GetMapping("/{id}")
    public EmployeeService.EmployeeResponse get(
            @PathVariable Long id,
            @AuthenticationPrincipal AppUserDetails principal) {
        EmployeeService.EmployeeResponse employee = employeeService.get(id);
        branchAccess.require(principal.getUser(), employee.branchId());
        return employee;
    }

    /** Requirement 2-C / 4-H: move a staff member between branches. */
    @PatchMapping("/{id}/branch")
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public EmployeeService.EmployeeResponse transfer(
            @PathVariable Long id,
            @RequestBody TransferRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        EmployeeService.EmployeeResponse employee = employeeService.get(id);
        branchAccess.require(principal.getUser(), employee.branchId());
        branchAccess.require(principal.getUser(), request.branchId());
        return employeeService.transferToBranch(id, request.branchId());
    }

    @PutMapping("/{id}/weekly-off")
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public EmployeeService.EmployeeResponse weeklyOff(
            @PathVariable Long id,
            @RequestBody WeeklyOffRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), employeeService.get(id).branchId());
        return employeeService.updateWeeklyOff(id, request.days());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public EmployeeService.EmployeeResponse update(
            @PathVariable Long id,
            @RequestBody EmployeeService.UpdateEmployeeRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), employeeService.get(id).branchId());
        return employeeService.update(id, request);
    }

    public record TransferRequest(Long branchId) {
    }

    public record WeeklyOffRequest(Set<DayOfWeek> days) {
    }
}
