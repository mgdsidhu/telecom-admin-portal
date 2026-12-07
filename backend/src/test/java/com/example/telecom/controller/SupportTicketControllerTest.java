package com.example.telecom.controller;

import com.example.telecom.model.Customer;
import com.example.telecom.model.SupportTicket;
import com.example.telecom.repository.CustomerRepository;
import com.example.telecom.repository.SupportTicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SupportTicketControllerTest {

    private static final Instant RESOLVED_AT = Instant.parse("2026-01-02T03:04:05Z");

    private final SupportTicketRepository repository = mock(SupportTicketRepository.class);
    private final CustomerRepository customerRepository = mock(CustomerRepository.class);

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = ApiMockMvc.standalone(new SupportTicketController(repository, customerRepository));
        when(repository.save(any(SupportTicket.class))).thenAnswer(invocation -> {
            SupportTicket saved = invocation.getArgument(0);
            if (saved.getId() == null) {
                saved.setId(31L);
            }
            return saved;
        });
    }

    @Test
    void getTicketsWithoutFiltersReturnsNewestFirstPage() throws Exception {
        when(repository.findAllByOrderByCreatedAtDesc(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(ticket(1L)), PageRequest.of(0, 5), 12));

        mockMvc.perform(get("/api/tickets").param("page", "0").param("size", "5")).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1)).andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.totalPages").value(3)).andExpect(jsonPath("$.totalElements").value(12))
                .andExpect(jsonPath("$.hasNext").value(true)).andExpect(jsonPath("$.content[0].customer_id").value(5))
                .andExpect(jsonPath("$.content[0].customer_name").value("First5 Last5"))
                .andExpect(jsonPath("$.content[0].priority").value("HIGH"))
                .andExpect(jsonPath("$.content[0].status").value("OPEN"));
    }

    @Test
    void getTicketsPassesFiltersToTheFilteredQuery() throws Exception {
        when(repository.findFiltered(eq(SupportTicket.Priority.HIGH), eq(SupportTicket.Status.OPEN), eq(5L),
                any(Pageable.class))).thenReturn(new PageImpl<>(List.of(ticket(1L))));

        mockMvc.perform(get("/api/tickets").param("priority", "HIGH").param("status", "OPEN").param("customerId", "5"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(1));
    }

    @Test
    void getTicketsTreatsEmptyFiltersAsAbsent() throws Exception {
        when(repository.findAllByOrderByCreatedAtDesc(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));

        mockMvc.perform(get("/api/tickets").param("priority", "").param("status", "")).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0));
    }

    @Test
    void getTicketsRejectsAnUnknownPriority() throws Exception {
        mockMvc.perform(get("/api/tickets").param("priority", "CRITICAL")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("priority"));
    }

    @Test
    void getTicketReturnsNotFoundForUnknownId() throws Exception {
        when(repository.findById(anyLong())).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/tickets/404")).andExpect(status().isNotFound());
    }

    @Test
    void createTicketOpensATicketForAKnownCustomer() throws Exception {
        when(customerRepository.findById(5L)).thenReturn(Optional.of(customer(5L)));

        String body = """
                {"customerId":5,"subject":"No signal","priority":"URGENT"}
                """;

        mockMvc.perform(post("/api/tickets").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(31))
                .andExpect(jsonPath("$.status").value("OPEN")).andExpect(jsonPath("$.priority").value("URGENT"))
                .andExpect(jsonPath("$.description").value(""));
    }

    @Test
    void createTicketRejectsAnUnknownCustomer() throws Exception {
        when(customerRepository.findById(99L)).thenReturn(Optional.empty());

        String body = """
                {"customerId":99,"subject":"No signal","priority":"LOW"}
                """;

        mockMvc.perform(post("/api/tickets").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Customer 99 does not exist."));

        verify(repository, never()).save(any(SupportTicket.class));
    }

    @Test
    void createTicketRequiresCustomerAndPriority() throws Exception {
        String body = """
                {"subject":"No signal"}
                """;

        mockMvc.perform(post("/api/tickets").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.length()").value(2))
                .andExpect(jsonPath("$.errors[0].field").value("customerId"))
                .andExpect(jsonPath("$.errors[1].field").value("priority"));
    }

    @Test
    void updateTicketWithoutCustomerIdMarksResolvedTickets() throws Exception {
        when(repository.findById(1L)).thenReturn(Optional.of(ticket(1L)));

        String body = """
                {"subject":"No signal","description":"Fixed by tower reset","priority":"HIGH","status":"RESOLVED"}
                """;

        mockMvc.perform(put("/api/tickets/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.resolved_at").value(notNullValue()));
    }

    @Test
    void updateTicketKeepsTheOriginalResolutionTimeWhileStillResolved() throws Exception {
        SupportTicket resolved = ticket(1L);
        resolved.setStatus(SupportTicket.Status.RESOLVED);
        resolved.setResolvedAt(RESOLVED_AT);
        when(repository.findById(1L)).thenReturn(Optional.of(resolved));

        String body = """
                {"subject":"No signal (typo fixed)","priority":"HIGH","status":"CLOSED"}
                """;

        mockMvc.perform(put("/api/tickets/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.resolved_at").value(RESOLVED_AT.toString()));
    }

    @Test
    void updateTicketClearsTheResolutionTimeWhenReopened() throws Exception {
        SupportTicket resolved = ticket(1L);
        resolved.setStatus(SupportTicket.Status.RESOLVED);
        resolved.setResolvedAt(RESOLVED_AT);
        when(repository.findById(1L)).thenReturn(Optional.of(resolved));

        String body = """
                {"subject":"No signal","priority":"HIGH","status":"IN_PROGRESS"}
                """;

        mockMvc.perform(put("/api/tickets/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.resolved_at").value(nullValue()));
    }

    @Test
    void updateTicketReturnsNotFoundForUnknownId() throws Exception {
        when(repository.findById(anyLong())).thenReturn(Optional.empty());

        String body = """
                {"subject":"No signal","priority":"HIGH","status":"OPEN"}
                """;

        mockMvc.perform(put("/api/tickets/404").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteTicketReturnsNoContentWhenPresent() throws Exception {
        when(repository.existsById(1L)).thenReturn(true);

        mockMvc.perform(delete("/api/tickets/1")).andExpect(status().isNoContent());

        verify(repository).deleteById(1L);
    }

    @Test
    void deleteTicketReturnsNotFoundWhenMissing() throws Exception {
        when(repository.existsById(404L)).thenReturn(false);

        mockMvc.perform(delete("/api/tickets/404")).andExpect(status().isNotFound());

        verify(repository, never()).deleteById(anyLong());
    }

    private static SupportTicket ticket(Long id) {
        SupportTicket ticket = new SupportTicket(customer(5L), "Subject " + id, null, SupportTicket.Priority.HIGH);
        ticket.setId(id);
        return ticket;
    }

    private static Customer customer(Long id) {
        Customer customer = new Customer("First" + id, "Last" + id, "customer" + id + "@example.com", "555-000" + id,
                null);
        customer.setId(id);
        return customer;
    }
}
