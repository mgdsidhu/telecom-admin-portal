package com.example.telecom.repository;

import com.example.telecom.model.Customer;
import com.example.telecom.model.UsageRecord;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

// One pooled connection: every connection to "jdbc:sqlite::memory:" opens its own empty database.
@SpringBootTest(properties = "spring.datasource.hikari.maximum-pool-size=1")
@Transactional
class UsageRecordRepositoryTest {

    @Autowired
    private UsageRecordRepository repository;

    @Autowired
    private CustomerRepository customerRepository;

    @Test
    void findFilteredTreatsDateToAsAnExclusiveUpperBound() {
        Customer customer = customerRepository
                .save(new Customer("Ada", "Lovelace", "ada@example.com", "555-0100", null));
        Instant lastMomentInRange = Instant.parse("2024-01-31T23:59:59Z");
        Instant upperBound = Instant.parse("2024-02-01T00:00:00Z");
        repository.save(usage(customer, lastMomentInRange));
        repository.save(usage(customer, upperBound));

        List<Instant> found = repository
                .findFiltered(null, null, Instant.parse("2024-01-01T00:00:00Z"), upperBound, PageRequest.of(0, 10))
                .map(UsageRecord::getRecordedAt).getContent();

        assertEquals(List.of(lastMomentInRange), found, "records stamped exactly at dateTo are outside the range");
    }

    private static UsageRecord usage(Customer customer, Instant recordedAt) {
        return new UsageRecord(customer, UsageRecord.Type.DATA, BigDecimal.ONE, BigDecimal.ONE, recordedAt);
    }
}
