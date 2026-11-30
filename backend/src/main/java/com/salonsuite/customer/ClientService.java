package com.salonsuite.customer;

import com.salonsuite.appointment.Appointment;
import com.salonsuite.appointment.AppointmentMapper;
import com.salonsuite.appointment.AppointmentStatus;
import com.salonsuite.branch.Branch;
import com.salonsuite.common.exception.ApiException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ClientService {

    private final ClientRepository clientRepository;
    private final ClientHistoryRepository historyRepository;

    public ClientService(ClientRepository clientRepository, ClientHistoryRepository historyRepository) {
        this.clientRepository = clientRepository;
        this.historyRepository = historyRepository;
    }

    public List<ClientDtos.ClientSummary> list(Long branchId) {
        Map<Long, ClientVisitStats> stats = statsByClient(branchId);
        return clientRepository.findByBranchIdAndActiveTrueOrderByFirstNameAscLastNameAsc(branchId).stream()
                .map(customer -> toSummary(customer, stats.get(customer.getId())))
                .toList();
    }

    public ClientDtos.ClientDetail detail(Long clientId, Long branchId) {
        Customer customer = find(clientId, branchId);
        return new ClientDtos.ClientDetail(
                toSummary(customer, statsByClient(branchId).get(clientId)),
                historyRepository.history(clientId, branchId).stream()
                        .map(AppointmentMapper::toResponse)
                        .toList());
    }

    /** An invoice exists only for a completed visit. */
    public ClientDtos.Invoice invoice(Long clientId, Long appointmentId, Long branchId) {
        Customer customer = find(clientId, branchId);
        Appointment appointment = historyRepository
                .findByIdAndCustomerIdAndBranchId(appointmentId, clientId, branchId)
                .orElseThrow(() -> ApiException.notFound("Visit not found for this client."));

        if (appointment.getStatus() != AppointmentStatus.COMPLETED) {
            throw ApiException.badRequest("An invoice is available only after the visit is completed.");
        }

        Branch branch = appointment.getBranch();
        return new ClientDtos.Invoice(
                "INV-" + appointment.getCode(),
                new ClientDtos.InvoiceBranch(
                        branch.getName(), branch.getAddress(), branch.getCity(),
                        branch.getPhone(), branch.getEmail()),
                toSummary(customer, statsByClient(branchId).get(clientId)),
                AppointmentMapper.toResponse(appointment));
    }

    private Customer find(Long clientId, Long branchId) {
        return clientRepository.findByIdAndBranchIdAndActiveTrue(clientId, branchId)
                .orElseThrow(() -> ApiException.notFound("Client not found in this branch."));
    }

    private Map<Long, ClientVisitStats> statsByClient(Long branchId) {
        return historyRepository.visitStats(branchId).stream()
                .collect(Collectors.toMap(ClientVisitStats::customerId, Function.identity()));
    }

    private ClientDtos.ClientSummary toSummary(Customer customer, ClientVisitStats stats) {
        String fullName = (customer.getFirstName() + " "
                + (customer.getLastName() == null ? "" : customer.getLastName())).trim();
        return new ClientDtos.ClientSummary(
                customer.getId(),
                fullName,
                customer.getMobile(),
                customer.getPhone(),
                customer.getEmail(),
                customer.getGender(),
                customer.getNotes(),
                customer.getCreatedAt(),
                stats == null ? 0 : stats.completedVisits(),
                stats == null ? BigDecimal.ZERO : stats.totalSpent(),
                stats == null ? null : stats.lastVisitAt());
    }
}