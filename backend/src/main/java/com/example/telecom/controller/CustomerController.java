package com.example.telecom.controller;

import com.example.telecom.model.Customer;
import com.example.telecom.model.Plan;
import com.example.telecom.repository.CustomerRepository;
import com.example.telecom.repository.PlanRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.groups.Default;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {

    private static final Logger LOG = LoggerFactory.getLogger(CustomerController.class);

    private final CustomerRepository repository;
    private final PlanRepository planRepository;

    public CustomerController(CustomerRepository repository, PlanRepository planRepository) {
        this.repository = repository;
        this.planRepository = planRepository;
    }

    @GetMapping
    public List<CustomerResponse> getAllCustomers() {
        LOG.info("Fetching all customers");
        List<CustomerResponse> customers = repository.findAll(PageRequest.of(0, 1000)).stream()
                .map(CustomerResponse::from).toList();
        LOG.debug("Found {} customers", customers.size());
        return customers;
    }

    @GetMapping("/{id}")
    public ResponseEntity<CustomerResponse> getCustomer(@PathVariable Long id) {
        LOG.info("Fetching customer with id={}", id);
        return repository.findById(id).map(customer -> {
            LOG.debug("Found customer: id={}", customer.getId());
            return ResponseEntity.ok(CustomerResponse.from(customer));
        }).orElseGet(() -> {
            LOG.warn("Customer not found: id={}", id);
            return ResponseEntity.notFound().build();
        });
    }

    @PostMapping
    public ResponseEntity<CustomerResponse> createCustomer(
            @Validated({Default.class, OnCreate.class}) @RequestBody CustomerRequest request) {
        LOG.info("Creating customer");
        Plan plan = planRepository.findById(request.planId()).orElseThrow(() -> {
            LOG.warn("Plan not found for customer creation: planId={}", request.planId());
            return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plan " + request.planId() + " does not exist.");
        });
        Customer customer = new Customer(request.firstName(), request.lastName(), request.email(), request.phone(),
                plan);
        if (request.balance() != null) {
            customer.setBalance(request.balance());
        }
        Customer saved = repository.save(customer);
        LOG.info("Customer created: id={}", saved.getId());
        return ResponseEntity.ok(CustomerResponse.from(saved));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CustomerResponse> updateCustomer(@PathVariable Long id,
            @Valid @RequestBody CustomerRequest request) {
        LOG.info("Updating customer: id={}", id);
        return repository.findById(id).map(customer -> {
            customer.setFirstName(request.firstName());
            customer.setLastName(request.lastName());
            customer.setEmail(request.email());
            customer.setPhone(request.phone());
            if (request.planId() != null) {
                planRepository.findById(request.planId()).ifPresent(customer::setPlan);
            }
            if (request.status() != null) {
                customer.setStatus(request.status());
            }
            if (request.balance() != null) {
                customer.setBalance(request.balance());
            }
            Customer saved = repository.save(customer);
            LOG.info("Customer updated: id={}", saved.getId());
            return ResponseEntity.ok(CustomerResponse.from(saved));
        }).orElseGet(() -> {
            LOG.warn("Customer not found for update: id={}", id);
            return ResponseEntity.notFound().build();
        });
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCustomer(@PathVariable Long id) {
        LOG.info("Deleting customer: id={}", id);
        if (!repository.existsById(id)) {
            LOG.warn("Customer not found for deletion: id={}", id);
            return ResponseEntity.notFound().build();
        }
        repository.deleteById(id);
        LOG.info("Customer deleted: id={}", id);
        return ResponseEntity.noContent().build();
    }

    public record CustomerRequest(@NotBlank @Size(max = 100) String firstName,
            @NotBlank @Size(max = 100) String lastName, @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 40) String phone, @NotNull(groups = OnCreate.class) Long planId,
            Customer.Status status, BigDecimal balance) {
    }

    public record CustomerResponse(Long id, String first_name, String last_name, String email, String phone,
            Long plan_id, String plan_name, String status, BigDecimal balance, String activated_at, String created_at) {
        public static CustomerResponse from(Customer customer) {
            return new CustomerResponse(customer.getId(), customer.getFirstName(), customer.getLastName(),
                    customer.getEmail(), customer.getPhone(),
                    customer.getPlan() != null ? customer.getPlan().getId() : null,
                    customer.getPlan() != null ? customer.getPlan().getName() : null, customer.getStatus().name(),
                    customer.getBalance(),
                    customer.getActivatedAt() != null ? customer.getActivatedAt().toString() : null,
                    customer.getCreatedAt() != null ? customer.getCreatedAt().toString() : null);
        }
    }
}
