package com.salonsuite.customer;

import com.salonsuite.appointment.AppointmentDtos;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

public final class ClientDtos {

    private ClientDtos() {
    }

    public record ClientSummary(
            Long id,
            String fullName,
            String mobile,
            String phone,
            String email,
            String gender,
            String notes,
            Instant createdAt,
            long completedVisits,
            BigDecimal totalSpent,
            LocalDateTime lastVisitAt
    ) {
    }

    public record ClientDetail(
            ClientSummary client,
            List<AppointmentDtos.AppointmentResponse> history
    ) {
    }

    public record InvoiceBranch(
            String name,
            String address,
            String city,
            String phone,
            String email
    ) {
    }

    public record Invoice(
            String invoiceNumber,
            InvoiceBranch branch,
            ClientSummary client,
            AppointmentDtos.AppointmentResponse visit
    ) {
    }
}