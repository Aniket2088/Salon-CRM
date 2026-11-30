package com.salonsuite.customer;

import com.salonsuite.branch.Branch;
import com.salonsuite.branch.BranchRepository;
import com.salonsuite.common.exception.ApiException;
import com.salonsuite.security.AppUserDetails;
import com.salonsuite.security.BranchAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {

    private final CustomerRepository customerRepository;
    private final BranchRepository branchRepository;
    private final BranchAccess branchAccess;

    public CustomerController(
            CustomerRepository customerRepository,
            BranchRepository branchRepository,
            BranchAccess branchAccess) {
        this.customerRepository = customerRepository;
        this.branchRepository = branchRepository;
        this.branchAccess = branchAccess;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<CustomerResponse> search(
            @RequestParam(name = "q", defaultValue = "") String query,
            @RequestParam(required = false) Long branchId,
            @AuthenticationPrincipal AppUserDetails principal) {

        Long scopedBranch = branchAccess.scope(principal.getUser(), branchId);

        if (query.isBlank()) {
            List<Customer> recent = scopedBranch == null
                    ? customerRepository.findTop8ByActiveTrueOrderByCreatedAtDesc()
                    : customerRepository.findTop20ByBranchIdAndActiveTrueOrderByCreatedAtDesc(scopedBranch);
            return recent.stream().limit(8).map(this::toResponse).toList();
        }
        return customerRepository.search(query.trim(), scopedBranch, PageRequest.of(0, 20)).stream()
                .map(this::toResponse)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CustomerResponse create(
            @Valid @RequestBody CreateCustomerRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {

        Long scopedBranch = branchAccess.scope(principal.getUser(), request.branchId());
        String mobile = request.mobile().trim();
        if (customerRepository.existsByMobile(mobile)) {
            throw ApiException.conflict("A client with mobile " + mobile + " already exists. Search for them instead.");
        }

        Branch branch = scopedBranch == null ? null
                : branchRepository.findById(scopedBranch)
                        .orElseThrow(() -> ApiException.notFound("Branch not found."));

        Customer customer = Customer.builder()
                .firstName(request.firstName().trim())
                .lastName(request.lastName() == null ? null : request.lastName().trim())
                .mobile(mobile)
                .phone(request.phone())
                .email(request.email())
                .gender(request.gender())
                .notes(request.notes())
                .branch(branch)
                .build();

        return toResponse(customerRepository.save(customer));
    }

    private CustomerResponse toResponse(Customer customer) {
        String fullName = (customer.getFirstName() + " " +
                (customer.getLastName() == null ? "" : customer.getLastName())).trim();
        return new CustomerResponse(
                customer.getId(),
                customer.getFirstName(),
                customer.getLastName(),
                fullName,
                customer.getMobile(),
                customer.getPhone(),
                customer.getEmail(),
                customer.getGender(),
                customer.getNotes(),
                customer.getTotalVisits(),
                customer.getBranch() == null ? null : customer.getBranch().getId()
        );
    }

    public record CreateCustomerRequest(
            @NotBlank(message = "First name is required")
            @Size(max = 80, message = "First name is too long")
            String firstName,

            @Size(max = 80, message = "Last name is too long")
            String lastName,

            @NotBlank(message = "Mobile number is required")
            @Pattern(regexp = "^[0-9+\\-\\s]{6,20}$", message = "Enter a valid mobile number")
            String mobile,

            String phone,
            String email,
            String gender,
            String notes,
            Long branchId
    ) {
    }

    public record CustomerResponse(
            Long id,
            String firstName,
            String lastName,
            String fullName,
            String mobile,
            String phone,
            String email,
            String gender,
            String notes,
            int totalVisits,
            Long branchId
    ) {
    }
}
