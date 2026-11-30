package com.salonsuite.catalog;

import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/services")
public class CatalogController {

    private static final String CAN_MANAGE = "hasAnyRole('OWNER','ADMIN','MANAGER')";

    private final SalonServiceRepository salonServiceRepository;
    private final CatalogService catalogService;

    public CatalogController(SalonServiceRepository salonServiceRepository, CatalogService catalogService) {
        this.salonServiceRepository = salonServiceRepository;
        this.catalogService = catalogService;
    }

    /** Active services only — used by the booking screens. Unchanged. */
    @GetMapping
    public List<ServiceResponse> list() {
        return salonServiceRepository.findAllByActiveTrueOrderByCategoryAscNameAsc().stream()
                .map(service -> new ServiceResponse(
                        service.getId(),
                        service.getName(),
                        service.getCategory(),
                        service.getDurationMinutes(),
                        service.getPrice(),
                        service.getDescription()))
                .toList();
    }

    /** Full catalogue including inactive services, with usage counts — for the Services page. */
    @GetMapping("/manage")
    public List<CatalogService.ManagedService> manage() {
        return catalogService.listAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(CAN_MANAGE)
    public CatalogService.ManagedService create(@Valid @RequestBody CatalogService.ServiceRequest request) {
        return catalogService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize(CAN_MANAGE)
    public CatalogService.ManagedService update(
            @PathVariable Long id, @Valid @RequestBody CatalogService.ServiceRequest request) {
        return catalogService.update(id, request);
    }

    @PatchMapping("/{id}/active")
    @PreAuthorize(CAN_MANAGE)
    public CatalogService.ManagedService setActive(@PathVariable Long id, @RequestBody ActiveRequest request) {
        return catalogService.setActive(id, request.active());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(CAN_MANAGE)
    public void delete(@PathVariable Long id) {
        catalogService.delete(id);
    }

    public record ServiceResponse(
            Long id,
            String name,
            ServiceCategory category,
            int durationMinutes,
            BigDecimal price,
            String description
    ) {
    }

    public record ActiveRequest(boolean active) {
    }
}