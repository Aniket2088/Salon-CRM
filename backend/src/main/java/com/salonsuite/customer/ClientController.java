package com.salonsuite.customer;

import com.salonsuite.common.exception.ApiException;
import com.salonsuite.security.AppUserDetails;
import com.salonsuite.security.BranchAccess;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/clients")
public class ClientController {

    private final ClientService clientService;
    private final BranchAccess branchAccess;

    public ClientController(ClientService clientService, BranchAccess branchAccess) {
        this.clientService = clientService;
        this.branchAccess = branchAccess;
    }

    @GetMapping
    public List<ClientDtos.ClientSummary> list(
            @RequestParam(required = false) Long branchId,
            @AuthenticationPrincipal AppUserDetails principal) {
        return clientService.list(checkBranch(principal, branchId));
    }

    @GetMapping("/{id}")
    public ClientDtos.ClientDetail detail(
            @PathVariable Long id,
            @RequestParam(required = false) Long branchId,
            @AuthenticationPrincipal AppUserDetails principal) {
        return clientService.detail(id, checkBranch(principal, branchId));
    }

    @GetMapping("/{id}/invoices/{appointmentId}")
    public ClientDtos.Invoice invoice(
            @PathVariable Long id,
            @PathVariable Long appointmentId,
            @RequestParam(required = false) Long branchId,
            @AuthenticationPrincipal AppUserDetails principal) {
        return clientService.invoice(id, appointmentId, checkBranch(principal, branchId));
    }

    private Long checkBranch(AppUserDetails principal, Long branchId) {
        if (branchId == null) {
            throw ApiException.badRequest("Select a branch.");
        }
        branchAccess.require(principal.getUser(), branchId);
        return branchId;
    }
}