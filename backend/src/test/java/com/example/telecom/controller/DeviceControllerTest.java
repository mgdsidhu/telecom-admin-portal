package com.example.telecom.controller;

import com.example.telecom.model.Customer;
import com.example.telecom.model.Device;
import com.example.telecom.repository.CustomerRepository;
import com.example.telecom.repository.DeviceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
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

class DeviceControllerTest {

    private final DeviceRepository repository = mock(DeviceRepository.class);
    private final CustomerRepository customerRepository = mock(CustomerRepository.class);

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = ApiMockMvc.standalone(new DeviceController(repository, customerRepository));
        when(repository.save(any(Device.class))).thenAnswer(invocation -> {
            Device saved = invocation.getArgument(0);
            if (saved.getId() == null) {
                saved.setId(21L);
            }
            return saved;
        });
    }

    @Test
    void getAllDevicesReturnsSnakeCaseFieldsWithCustomerName() throws Exception {
        Device assigned = device(1L);
        assigned.setCustomer(customer(7L));
        assigned.setStatus(Device.Status.ASSIGNED);
        when(repository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(assigned, device(2L))));

        mockMvc.perform(get("/api/devices")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].imei").value("35000000000001"))
                .andExpect(jsonPath("$[0].sim_number").value("8900000000000000001"))
                .andExpect(jsonPath("$[0].customer_id").value(7))
                .andExpect(jsonPath("$[0].customer_name").value("First7 Last7"))
                .andExpect(jsonPath("$[0].status").value("ASSIGNED"))
                .andExpect(jsonPath("$[1].customer_name").value(nullValue()));
    }

    @Test
    void getDeviceReturnsNotFoundForUnknownId() throws Exception {
        when(repository.findById(anyLong())).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/devices/404")).andExpect(status().isNotFound());
    }

    @Test
    void createDeviceWithoutCustomerStartsAvailable() throws Exception {
        String body = """
                {"imei":"351234567890123","model":"Pixel 9","simNumber":"8901234567890123456","customerId":null}
                """;

        mockMvc.perform(post("/api/devices").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(21))
                .andExpect(jsonPath("$.status").value("AVAILABLE"))
                .andExpect(jsonPath("$.customer_id").value(nullValue()));
    }

    @Test
    void createDeviceAssignsAKnownCustomer() throws Exception {
        when(customerRepository.findById(7L)).thenReturn(Optional.of(customer(7L)));

        String body = """
                {"imei":"351234567890123","model":"Pixel 9","simNumber":"8901234567890123456","customerId":7}
                """;

        mockMvc.perform(post("/api/devices").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.customer_id").value(7))
                .andExpect(jsonPath("$.assigned_at").value(notNullValue()));
    }

    @Test
    void createDeviceRejectsBlankRequiredFields() throws Exception {
        String body = """
                {"imei":"","model":"Pixel 9","simNumber":"  "}
                """;

        mockMvc.perform(post("/api/devices").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.length()").value(2))
                .andExpect(jsonPath("$.errors[0].field").value("imei"))
                .andExpect(jsonPath("$.errors[1].field").value("simNumber"));

        verify(repository, never()).save(any(Device.class));
    }

    @Test
    void updateDeviceToAvailableReleasesTheCustomer() throws Exception {
        Device assigned = device(1L);
        assigned.setCustomer(customer(7L));
        assigned.setStatus(Device.Status.ASSIGNED);
        assigned.setAssignedAt(Instant.parse("2024-01-01T00:00:00Z"));
        when(repository.findById(1L)).thenReturn(Optional.of(assigned));

        String body = """
                {"imei":"35000000000001","model":"Model 1","simNumber":"8900000000000000001",
                 "customerId":null,"status":"AVAILABLE"}
                """;

        mockMvc.perform(put("/api/devices/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("AVAILABLE"))
                .andExpect(jsonPath("$.customer_id").value(nullValue()))
                .andExpect(jsonPath("$.assigned_at").value(nullValue()));
    }

    @Test
    void updateDeviceRejectsAnUnknownStatus() throws Exception {
        String body = """
                {"imei":"35000000000001","model":"Model 1","simNumber":"8900000000000000001","status":"STOLEN"}
                """;

        mockMvc.perform(put("/api/devices/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("status"));

        verify(repository, never()).save(any(Device.class));
    }

    @Test
    void updateDeviceReturnsNotFoundForUnknownId() throws Exception {
        when(repository.findById(anyLong())).thenReturn(Optional.empty());

        String body = """
                {"imei":"35000000000001","model":"Model 1","simNumber":"8900000000000000001"}
                """;

        mockMvc.perform(put("/api/devices/404").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteDeviceReturnsNoContentWhenPresent() throws Exception {
        when(repository.existsById(1L)).thenReturn(true);

        mockMvc.perform(delete("/api/devices/1")).andExpect(status().isNoContent());

        verify(repository).deleteById(1L);
    }

    @Test
    void deleteDeviceReturnsNotFoundWhenMissing() throws Exception {
        when(repository.existsById(404L)).thenReturn(false);

        mockMvc.perform(delete("/api/devices/404")).andExpect(status().isNotFound());

        verify(repository, never()).deleteById(anyLong());
    }

    private static Device device(Long id) {
        Device device = new Device("3500000000000" + id, "Model " + id, "890000000000000000" + id);
        device.setId(id);
        return device;
    }

    private static Customer customer(Long id) {
        Customer customer = new Customer("First" + id, "Last" + id, "customer" + id + "@example.com", "555-000" + id,
                null);
        customer.setId(id);
        return customer;
    }
}
