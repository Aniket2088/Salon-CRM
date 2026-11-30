package com.salonsuite.catalog;

import com.salonsuite.common.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CatalogService {

    private final SalonServiceRepository repository;

    public CatalogService(SalonServiceRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<ManagedService> listAll() {
        return repository.findAllByOrderByCategoryAscNameAsc().stream().map(this::toResponse).toList();
    }

    @Transactional
    public ManagedService create(ServiceRequest request) {
        String name = request.name().trim();
        if (repository.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("A service named \"" + name + "\" already exists.");
        }
        SalonService service = SalonService.builder()
                .name(name)
                .category(request.category())
                .durationMinutes(request.durationMinutes())
                .price(request.price().setScale(2, RoundingMode.HALF_UP))
                .description(clean(request.description()))
                .active(request.active() == null || request.active())
                .build();
        return toResponse(repository.save(service));
    }

    @Transactional
    public ManagedService update(Long id, ServiceRequest request) {
        SalonService service = find(id);
        String name = request.name().trim();
        if (repository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw ApiException.conflict("A service named \"" + name + "\" already exists.");
        }
        service.setName(name);
        service.setCategory(request.category());
        service.setDurationMinutes(request.durationMinutes());
        service.setPrice(request.price().setScale(2, RoundingMode.HALF_UP));
        service.setDescription(clean(request.description()));
        if (request.active() != null) {
            service.setActive(request.active());
        }
        return toResponse(repository.save(service));
    }

    @Transactional
    public ManagedService setActive(Long id, boolean active) {
        SalonService service = find(id);
        service.setActive(active);
        return toResponse(repository.save(service));
    }

    /**
     * Hard-deletes a service only when it was never booked. Services that
     * appear in appointment history must be deactivated instead so old bills
     * and reports stay intact.
     */
    @Transactional
    public void delete(Long id) {
        SalonService service = find(id);
        long bookings = repository.countAppointmentUsage(id);
        if (bookings > 0) {
            throw ApiException.conflict("\"" + service.getName() + "\" is used in " + bookings
                    + (bookings == 1 ? " appointment" : " appointments")
                    + " and cannot be deleted. Deactivate it instead to hide it from new bookings.");
        }
        repository.detachFromStaff(id);
        repository.delete(service);
    }

    private SalonService find(Long id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("Service not found."));
    }

    private ManagedService toResponse(SalonService service) {
        return new ManagedService(
                service.getId(),
                service.getName(),
                service.getCategory(),
                service.getDurationMinutes(),
                service.getPrice(),
                service.getDescription(),
                service.isActive(),
                repository.countAppointmentUsage(service.getId()),
                repository.countStaffUsage(service.getId()));
    }

    private static String clean(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record ServiceRequest(
            @jakarta.validation.constraints.NotBlank(message = "Service name is required.")
            @jakarta.validation.constraints.Size(max = 120, message = "Name can be at most 120 characters.")
            String name,
            @jakarta.validation.constraints.NotNull(message = "Choose a category.")
            ServiceCategory category,
            @jakarta.validation.constraints.Min(value = 5, message = "Duration must be at least 5 minutes.")
            @jakarta.validation.constraints.Max(value = 600, message = "Duration cannot exceed 600 minutes.")
            int durationMinutes,
            @jakarta.validation.constraints.NotNull(message = "Price is required.")
            @jakarta.validation.constraints.DecimalMin(value = "0.00", message = "Price cannot be negative.")
            @jakarta.validation.constraints.DecimalMax(value = "9999999.99", message = "Price is too large.")
            BigDecimal price,
            @jakarta.validation.constraints.Size(max = 255, message = "Description can be at most 255 characters.")
            String description,
            Boolean active
    ) {
    }

    public record ManagedService(
            Long id,
            String name,
            ServiceCategory category,
            int durationMinutes,
            BigDecimal price,
            String description,
            boolean active,
            long bookingCount,
            long staffCount
    ) {
    }
}