package com.example.telecom.repository;

import com.example.telecom.controller.CustomerController.CustomerResponse;
import com.example.telecom.controller.DeviceController.DeviceResponse;
import com.example.telecom.controller.SupportTicketController.TicketResponse;
import com.example.telecom.controller.UsageRecordController.UsageRecordResponse;
import com.example.telecom.model.Customer;
import com.example.telecom.model.Device;
import com.example.telecom.model.Plan;
import com.example.telecom.model.SupportTicket;
import com.example.telecom.model.UsageRecord;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.function.Supplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {"spring.datasource.hikari.maximum-pool-size=1",
        "spring.jpa.properties.hibernate.generate_statistics=true"})
@Transactional
class ListQueryCountTest {
    @Autowired
    private CustomerRepository customers;
    @Autowired
    private PlanRepository plans;
    @Autowired
    private DeviceRepository devices;
    @Autowired
    private SupportTicketRepository tickets;
    @Autowired
    private UsageRecordRepository usage;
    @Autowired
    private EntityManager entityManager;
    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Test
    void listResponseMappingUsesAtMostADataQueryAndACountQuery() {
        for (int index = 0; index < 8; index++) {
            seedCustomer(index);
        }
        entityManager.flush();
        Long customerId = customers.findAll(PageRequest.of(0, 8)).getContent().getLast().getId();
        assertAll(
                () -> assertBounded("customer usage", 1, 1,
                        () -> usage.findByCustomerId(customerId, PageRequest.of(0, 1000))
                                .map(UsageRecordResponse::from)),
                () -> assertBounded("dashboard customers", 8, 8, () -> new PageImpl<>(
                        customers.findByStatus(Customer.Status.ACTIVE).stream().map(CustomerResponse::from).toList())),
                this::verifyPagedQueries);
    }

    private void seedCustomer(int index) {
        Plan plan = plans.save(new Plan("Plan " + index, BigDecimal.TEN, 5, 100, 100));
        Customer customer = customers.save(new Customer("Test", "Customer", "test" + index + "@example.com", "555-0100",
                index == 0 ? null : plan));
        Device device = new Device("imei-" + index, "Test device", "sim-" + index);
        device.setCustomer(index == 0 ? null : customer);
        devices.save(device);
        tickets.save(new SupportTicket(customer, "Test ticket", "", SupportTicket.Priority.MEDIUM));
        usage.save(new UsageRecord(customer, UsageRecord.Type.DATA, BigDecimal.ONE, BigDecimal.ONE, Instant.now()));
    }

    private void verifyPagedQueries() {
        for (int size : new int[] {1, 4, 8}) {
            PageRequest page = PageRequest.of(0, size);
            assertBounded("customers", size, 8, () -> customers.findAll(page).map(CustomerResponse::from));
            assertBounded("devices", size, 8, () -> devices.findAll(page).map(DeviceResponse::from));
            assertBounded("tickets", size, 8,
                    () -> tickets.findAllByOrderByCreatedAtDesc(page).map(TicketResponse::from));
            assertBounded("filtered tickets", size, 8, () -> tickets
                    .findFiltered(SupportTicket.Priority.MEDIUM, null, null, page).map(TicketResponse::from));
            assertBounded("usage", size, 8,
                    () -> usage.findAllByOrderByRecordedAtDesc(page).map(UsageRecordResponse::from));
            assertBounded("filtered usage", size, 8, () -> usage
                    .findFiltered(UsageRecord.Type.DATA, null, null, null, page).map(UsageRecordResponse::from));
        }
    }

    private void assertBounded(String name, int size, long total, Supplier<Page<?>> query) {
        entityManager.clear();
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        Page<?> result = query.get();
        assertEquals(size, result.getNumberOfElements(), name);
        assertEquals(total, result.getTotalElements(), name + " must retain rows with optional associations");
        long statements = statistics.getPrepareStatementCount();
        assertTrue(statements <= 2, name + " used " + statements + " queries, expected at most 2");
        assertEquals(0, statistics.getEntityFetchCount(), name + " must not issue secondary entity fetches");
    }
}
