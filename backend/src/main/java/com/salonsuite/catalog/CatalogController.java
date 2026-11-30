package com.salonsuite.catalog;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/services")
public class CatalogController {

    private final SalonServiceRepository salonServiceRepository;

    public CatalogController(SalonServiceRepository salonServiceRepository) {
        this.salonServiceRepository = salonServiceRepository;
    }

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

    public record ServiceResponse(
            Long id,
            String name,
            ServiceCategory category,
            int durationMinutes,
            BigDecimal price,
            String description
    ) {
    }
}
