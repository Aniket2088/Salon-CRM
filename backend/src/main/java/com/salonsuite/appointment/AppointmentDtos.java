package com.salonsuite.appointment;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

public final class AppointmentDtos {

    private AppointmentDtos() {
    }

    public record AppointmentRequest(
            @NotNull(message = "Branch is required")
            Long branchId,

            @NotNull(message = "Select a stylist")
            Long employeeId,

            Long customerId,

            @Size(max = 120, message = "Guest name is too long")
            String guestName,

            String guestMobile,

            @NotNull(message = "Start time is required")
            LocalDateTime startAt,

            @NotEmpty(message = "Select at least one service")
            List<Long> serviceIds,

            AppointmentStatus status,
            AppointmentSource source,

            @Size(max = 1000, message = "Notes are too long")
            String notes,

            BigDecimal discount
    ) {
    }

    public record StatusRequest(
            @NotNull(message = "Status is required")
            AppointmentStatus status,
            String reason
    ) {
    }

    public record ItemResponse(
            Long id,
            Long serviceId,
            String name,
            String category,
            BigDecimal price,
            int durationMinutes
    ) {
    }

    public record AppointmentResponse(
            Long id,
            String code,
            Long branchId,
            String branchName,
            Long employeeId,
            String employeeName,
            String employeeColor,
            Long customerId,
            String customerName,
            String customerMobile,
            String customerEmail,
            int customerVisits,
            LocalDateTime startAt,
            LocalDateTime endAt,
            int durationMinutes,
            AppointmentStatus status,
            AppointmentSource source,
            String notes,
            BigDecimal totalAmount,
            BigDecimal discount,
            BigDecimal payable,
            List<ItemResponse> items,
            String createdBy,
            String cancelReason,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record DaySummary(
            String date,
            int total,
            int booked,
            int completed,
            int cancelled,
            int upcoming,
            BigDecimal scheduledValue,
            BigDecimal completedValue
    ) {
    }
}
