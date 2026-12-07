package com.example.telecom.controller;

import com.example.telecom.model.Customer;
import com.example.telecom.model.Plan;
import com.example.telecom.repository.CustomerRepository;
import com.example.telecom.repository.PlanRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.orm.jpa.JpaSystemException;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.sql.SQLException;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.emptyString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Error contract of the API, exercised through CustomerController: every
 * failure is an RFC 9457 problem document.
 */
class ApiErrorHandlingTest {

    private static final String PROBLEM_JSON = "application/problem+json";

    private final CustomerRepository repository = mock(CustomerRepository.class);
    private final PlanRepository planRepository = mock(PlanRepository.class);

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = ApiMockMvc.standalone(new CustomerController(repository, planRepository));
    }

    @Test
    void invalidBodyReturnsFieldErrors() throws Exception {
        String body = """
                {"firstName":" ","lastName":"Lovelace","email":"not-an-email","phone":"555-0100"}
                """;

        mockMvc.perform(post("/api/customers").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400)).andExpect(jsonPath("$.title").value("Bad Request"))
                .andExpect(jsonPath("$.detail").value("Request validation failed."))
                .andExpect(jsonPath("$.instance").value("/api/customers"))
                .andExpect(jsonPath("$.errors.length()").value(3))
                .andExpect(jsonPath("$.errors[0].field").value("email"))
                .andExpect(jsonPath("$.errors[1].field").value("firstName"))
                .andExpect(jsonPath("$.errors[2].field").value("planId"))
                .andExpect(jsonPath("$.errors[2].message").value("must not be null"));

        verify(repository, never()).save(any(Customer.class));
    }

    @Test
    void planIdIsOptionalOnUpdate() throws Exception {
        when(repository.findById(1L)).thenReturn(Optional.of(customer()));
        when(repository.save(any(Customer.class))).thenAnswer(invocation -> invocation.getArgument(0));

        String body = """
                {"firstName":"Ada","lastName":"Lovelace","email":"ada@example.com","phone":"+1-438-863-7940",
                 "planId":null,"balance":0,"status":"ACTIVE"}
                """;

        mockMvc.perform(put("/api/customers/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.plan_id").value(2));
    }

    @Test
    void invalidEnumValueListsTheAllowedValues() throws Exception {
        String body = """
                {"firstName":"Ada","lastName":"Lovelace","email":"ada@example.com","phone":"555-0100",
                 "status":"DELETED"}
                """;

        mockMvc.perform(put("/api/customers/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("Invalid value for field 'status'."))
                .andExpect(jsonPath("$.errors[0].field").value("status"))
                .andExpect(jsonPath("$.errors[0].message").value("must be one of [ACTIVE, SUSPENDED, CANCELLED]"));

        verify(repository, never()).findById(anyLong());
    }

    @Test
    void malformedJsonIsABadRequest() throws Exception {
        mockMvc.perform(post("/api/customers").contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":"))
                .andExpect(status().isBadRequest()).andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("Request body is missing or is not valid JSON."));
    }

    @Test
    void nonNumericPathVariableIsABadRequest() throws Exception {
        mockMvc.perform(get("/api/customers/abc")).andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("Invalid value for parameter 'id'."))
                .andExpect(jsonPath("$.errors[0].message").value("must be a valid Long"));
    }

    @Test
    void unknownIdIsStillANotFoundWithoutBody() throws Exception {
        when(repository.findById(anyLong())).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/customers/404")).andExpect(status().isNotFound())
                .andExpect(content().string(emptyString()));
    }

    @Test
    void unknownPlanOnCreateIsAProblemDocument() throws Exception {
        when(planRepository.findById(99L)).thenReturn(Optional.empty());

        String body = """
                {"firstName":"Ada","lastName":"Lovelace","email":"ada@example.com","phone":"555-0100","planId":99}
                """;

        mockMvc.perform(post("/api/customers").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("Plan 99 does not exist."));
    }

    @Test
    void uniqueConstraintViolationIsAConflict() throws Exception {
        when(planRepository.findById(2L)).thenReturn(Optional.of(plan()));
        when(repository.save(any(Customer.class)))
                .thenThrow(new DataIntegrityViolationException("UNIQUE constraint failed: customers.email"));

        String body = """
                {"firstName":"Ada","lastName":"Lovelace","email":"taken@example.com","phone":"555-0100","planId":2}
                """;

        mockMvc.perform(post("/api/customers").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict()).andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.instance").value("/api/customers"))
                .andExpect(content().string(not(containsString("customers.email"))));
    }

    @Test
    void untranslatedSqliteConstraintFailureIsAConflict() throws Exception {
        when(planRepository.findById(2L)).thenReturn(Optional.of(plan()));
        SQLException sqliteUnique = new SQLException("[SQLITE_CONSTRAINT_UNIQUE] customers.email", null, 2067);
        when(repository.save(any(Customer.class))).thenThrow(
                new JpaSystemException(new IllegalStateException("could not execute statement", sqliteUnique)));

        String body = """
                {"firstName":"Ada","lastName":"Lovelace","email":"taken@example.com","phone":"555-0100","planId":2}
                """;

        mockMvc.perform(post("/api/customers").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict()).andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(content().string(not(containsString("customers.email"))));
    }

    @Test
    void otherDataAccessFailuresAreA500() throws Exception {
        when(repository.findAll(any(Pageable.class)))
                .thenThrow(new JpaSystemException(new IllegalStateException("database is locked")));

        mockMvc.perform(get("/api/customers")).andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.detail").value("An unexpected error occurred."));
    }

    @Test
    void unexpectedErrorsAreA500WithoutInternalDetails() throws Exception {
        when(repository.findAll(any(Pageable.class))).thenThrow(new IllegalStateException("connection pool secret"));

        mockMvc.perform(get("/api/customers")).andExpect(status().isInternalServerError())
                .andExpect(content().contentTypeCompatibleWith(PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("An unexpected error occurred."))
                .andExpect(jsonPath("$.instance").value("/api/customers"))
                .andExpect(content().string(not(containsString("secret"))))
                .andExpect(content().string(not(containsString("IllegalStateException"))));
    }

    @Test
    void problemDocumentsCarryTheRequestId() throws Exception {
        mockMvc.perform(get("/api/customers/abc").header("X-Request-Id", "trace-123"))
                .andExpect(status().isBadRequest()).andExpect(header().string("X-Request-Id", "trace-123"))
                .andExpect(jsonPath("$.requestId").value("trace-123"))
                .andExpect(jsonPath("$.instance").value("/api/customers/abc"));
    }

    private static Plan plan() {
        Plan plan = new Plan("Standard", new BigDecimal("40.00"), 10, 500, 500);
        plan.setId(2L);
        return plan;
    }

    private static Customer customer() {
        Customer customer = new Customer("First1", "Last1", "customer1@example.com", "555-0001", plan());
        customer.setId(1L);
        return customer;
    }
}
