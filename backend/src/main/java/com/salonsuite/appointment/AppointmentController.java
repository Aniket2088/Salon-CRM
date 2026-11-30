package com.salonsuite.appointment;

import com.salonsuite.security.AppUserDetails;
import com.salonsuite.security.BranchAccess;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final BranchAccess branchAccess;

    public AppointmentController(AppointmentService appointmentService, BranchAccess branchAccess) {
        this.appointmentService = appointmentService;
        this.branchAccess = branchAccess;
    }

    @GetMapping
    public List<AppointmentDtos.AppointmentResponse> list(
            @RequestParam(required = false) Long branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @AuthenticationPrincipal AppUserDetails principal) {

        Long scopedBranch = branchAccess.scope(principal.getUser(), branchId);
        LocalDate start = from == null ? LocalDate.now() : from;
        LocalDate end = to == null ? start : to;
        return appointmentService.list(scopedBranch, start, end);
    }

    @GetMapping("/summary")
    public AppointmentDtos.DaySummary summary(
            @RequestParam(required = false) Long branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @AuthenticationPrincipal AppUserDetails principal) {
        Long scopedBranch = branchAccess.scope(principal.getUser(), branchId);
        return appointmentService.summary(scopedBranch, date == null ? LocalDate.now() : date);
    }

    @GetMapping("/{id}")
    public AppointmentDtos.AppointmentResponse get(
            @PathVariable Long id,
            @AuthenticationPrincipal AppUserDetails principal) {
        AppointmentDtos.AppointmentResponse appointment = appointmentService.get(id);
        branchAccess.require(principal.getUser(), appointment.branchId());
        return appointment;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentDtos.AppointmentResponse create(
            @Valid @RequestBody AppointmentDtos.AppointmentRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), request.branchId());
        return appointmentService.create(request, principal.getUser().getName());
    }

    @PutMapping("/{id}")
    public AppointmentDtos.AppointmentResponse update(
            @PathVariable Long id,
            @Valid @RequestBody AppointmentDtos.AppointmentRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        AppointmentDtos.AppointmentResponse existing = appointmentService.get(id);
        branchAccess.require(principal.getUser(), existing.branchId());
        branchAccess.require(principal.getUser(), request.branchId());
        return appointmentService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public AppointmentDtos.AppointmentResponse changeStatus(
            @PathVariable Long id,
            @Valid @RequestBody AppointmentDtos.StatusRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), appointmentService.get(id).branchId());
        return appointmentService.changeStatus(id, request, principal.getUser().getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER','ADMIN','MANAGER')")
    public void delete(@PathVariable Long id, @AuthenticationPrincipal AppUserDetails principal) {
        branchAccess.require(principal.getUser(), appointmentService.get(id).branchId());
        appointmentService.delete(id);
    }
}
