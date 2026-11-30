package com.salonsuite.appointment;

import com.salonsuite.catalog.SalonService;
import com.salonsuite.customer.Customer;
import java.math.BigDecimal;
import java.util.List;

public final class AppointmentMapper {

    private AppointmentMapper() {
    }

    public static AppointmentDtos.AppointmentResponse toResponse(Appointment appointment) {
        Customer customer = appointment.getCustomer();
        String customerName = customer != null
                ? (customer.getFirstName() + " " + (customer.getLastName() == null ? "" : customer.getLastName())).trim()
                : (appointment.getGuestName() == null ? "Walk-in guest" : appointment.getGuestName());
        String customerMobile = customer != null ? customer.getMobile() : appointment.getGuestMobile();

        List<AppointmentDtos.ItemResponse> items = appointment.getItems().stream()
                .map(item -> new AppointmentDtos.ItemResponse(
                        item.getId(),
                        item.getService() == null ? null : item.getService().getId(),
                        item.getServiceName(),
                        item.getService() == null ? "OTHER" : item.getService().getCategory().name(),
                        item.getPrice(),
                        item.getDurationMinutes()))
                .toList();

        BigDecimal payable = appointment.getTotalAmount()
                .subtract(appointment.getDiscount() == null ? BigDecimal.ZERO : appointment.getDiscount());

        return new AppointmentDtos.AppointmentResponse(
                appointment.getId(),
                appointment.getCode(),
                appointment.getBranch().getId(),
                appointment.getBranch().getName(),
                appointment.getEmployee().getId(),
                appointment.getEmployee().getName(),
                appointment.getEmployee().getColor(),
                customer == null ? null : customer.getId(),
                customerName,
                customerMobile,
                customer == null ? null : customer.getEmail(),
                customer == null ? 0 : customer.getTotalVisits(),
                appointment.getStartAt(),
                appointment.getEndAt(),
                (int) java.time.Duration.between(appointment.getStartAt(), appointment.getEndAt()).toMinutes(),
                appointment.getStatus(),
                appointment.getSource(),
                appointment.getNotes(),
                appointment.getTotalAmount(),
                appointment.getDiscount(),
                payable,
                items,
                appointment.getCreatedBy(),
                appointment.getCancelReason(),
                appointment.getCreatedAt(),
                appointment.getUpdatedAt()
        );
    }

    public static AppointmentDtos.ItemResponse toItemResponse(AppointmentItem item) {
        SalonService service = item.getService();
        return new AppointmentDtos.ItemResponse(
                item.getId(),
                service == null ? null : service.getId(),
                item.getServiceName(),
                service == null ? "OTHER" : service.getCategory().name(),
                item.getPrice(),
                item.getDurationMinutes()
        );
    }
}
