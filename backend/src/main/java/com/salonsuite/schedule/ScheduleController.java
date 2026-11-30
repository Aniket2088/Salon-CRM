package com.salonsuite.schedule;

import com.salonsuite.common.exception.ApiException;
import com.salonsuite.employee.EmployeeService;
import com.salonsuite.security.AppUserDetails;
import com.salonsuite.security.BranchAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/schedule")
public class ScheduleController {

    private final ScheduleService scheduleService;
    private final EmployeeService employeeService;
    private final HolidayRepository holidayRepository;
    private final BranchAccess branchAccess;

    public ScheduleController(
            ScheduleService scheduleService,
            EmployeeService employeeService,
            HolidayRepository holidayRepository,
            BranchAccess branchAccess) {
        this.scheduleService = scheduleService;
        this.employeeService = employeeService;
        this.holidayRepository = holidayRepository;
        this.branchAccess = branchAccess;
    }

    @GetMapping
    public ScheduleService.ScheduleResponse get(
            @RequestParam Long branchId,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), branchId);
        return scheduleService.get(branchId);
    }

    @PutMapping("/weekly-off")
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public ScheduleService.ScheduleResponse updateWeeklyOff(
            @Valid @RequestBody WeeklyOffRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), request.branchId());
        return scheduleService.updateBranchWeeklyOff(request.branchId(), request.days());
    }

    @PutMapping("/employees/{employeeId}/weekly-off")
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public ScheduleService.EmployeeSchedule updateEmployeeWeeklyOff(
            @PathVariable Long employeeId,
            @RequestBody EmployeeWeeklyOffRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), employeeService.get(employeeId).branchId());
        return scheduleService.updateEmployeeWeeklyOff(employeeId, request.days());
    }

    @PostMapping("/holidays")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public ScheduleService.HolidayResponse addHoliday(
            @Valid @RequestBody HolidayRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), request.branchId());
        return scheduleService.addHoliday(request.branchId(), request.date(), request.name(), request.description());
    }

    @DeleteMapping("/holidays/{holidayId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public void deleteHoliday(
            @PathVariable Long holidayId,
            @AuthenticationPrincipal AppUserDetails principal) {
        Holiday holiday = holidayRepository.findById(holidayId)
                .orElseThrow(() -> ApiException.notFound("Holiday not found."));
        branchAccess.require(principal.getUser(), holiday.getBranch().getId());
        scheduleService.deleteHoliday(holidayId);
    }

    public record WeeklyOffRequest(@NotNull Long branchId, Set<DayOfWeek> days) {
    }

    public record EmployeeWeeklyOffRequest(Set<DayOfWeek> days) {
    }

    public record HolidayRequest(
            @NotNull Long branchId,
            @NotNull LocalDate date,
            String name,
            String description) {
    }
}
