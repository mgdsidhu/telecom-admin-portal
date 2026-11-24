package com.example.telecom.controller;

import com.example.telecom.model.Customer;
import com.example.telecom.model.UsageRecord;
import com.example.telecom.repository.UsageRecordRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class UsageRecordControllerTest {

    private final UsageRecordRepository repository = mock(UsageRecordRepository.class);

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = ApiMockMvc.standalone(new UsageRecordController(repository));
    }

    @Test
    void getUsageRecordsWithoutFiltersReturnsNewestFirstPage() throws Exception {
        when(repository.findAllByOrderByRecordedAtDesc(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(usage(1L))));

        mockMvc.perform(get("/api/usage").param("page", "0").param("size", "5")).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1)).andExpect(jsonPath("$.hasNext").value(false))
                .andExpect(jsonPath("$.content[0].customer_id").value(3))
                .andExpect(jsonPath("$.content[0].customer_name").value("First3 Last3"))
                .andExpect(jsonPath("$.content[0].type").value("DATA"))
                .andExpect(jsonPath("$.content[0].quantity").value(1.5))
                .andExpect(jsonPath("$.content[0].recorded_at").value("2024-01-15T10:00:00Z"));
    }

    @Test
    void getUsageRecordsCapsThePageSize() throws Exception {
        when(repository.findAllByOrderByRecordedAtDesc(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));

        mockMvc.perform(get("/api/usage").param("size", "5000")).andExpect(status().isOk());

        verify(repository).findAllByOrderByRecordedAtDesc(argThat(pageable -> pageable.getPageSize() == 100));
    }

    @Test
    void getUsageRecordsTurnsDateFiltersIntoAnInclusiveUtcRange() throws Exception {
        Instant from = Instant.parse("2024-01-01T00:00:00Z");
        Instant toExclusive = Instant.parse("2024-02-01T00:00:00Z");
        when(repository.findFiltered(eq(UsageRecord.Type.DATA), eq(3L), eq(from), eq(toExclusive), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(usage(1L))));

        mockMvc.perform(get("/api/usage").param("type", "DATA").param("customerId", "3").param("dateFrom", "2024-01-01")
                .param("dateTo", "2024-01-31")).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
    }

    @Test
    void getUsageRecordsTreatsEmptyFiltersAsAbsent() throws Exception {
        when(repository.findAllByOrderByRecordedAtDesc(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));

        mockMvc.perform(get("/api/usage").param("type", "").param("dateFrom", "").param("dateTo", ""))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(0));
    }

    @Test
    void getUsageRecordsRejectsAnUnknownType() throws Exception {
        mockMvc.perform(get("/api/usage").param("type", "MMS")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("type"));
    }

    @Test
    void getUsageRecordsRejectsAMalformedDate() throws Exception {
        mockMvc.perform(get("/api/usage").param("dateFrom", "01/31/2024")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("dateFrom"));
    }

    @Test
    void getByCustomerReturnsThatCustomersRecords() throws Exception {
        when(repository.findByCustomerId(eq(3L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(usage(1L), usage(2L))));

        mockMvc.perform(get("/api/usage/customer/3")).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2)).andExpect(jsonPath("$[1].id").value(2));
    }

    private static UsageRecord usage(Long id) {
        Customer customer = new Customer("First3", "Last3", "customer3@example.com", "555-0003", null);
        customer.setId(3L);
        UsageRecord usage = new UsageRecord(customer, UsageRecord.Type.DATA, new BigDecimal("1.5"),
                new BigDecimal("0.25"), Instant.parse("2024-01-15T10:00:00Z"));
        usage.setId(id);
        return usage;
    }
}
