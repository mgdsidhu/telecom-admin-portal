package com.example.telecom.repository;

import com.example.telecom.model.Device;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface DeviceRepository extends JpaRepository<Device, Long> {
    @Override
    @EntityGraph(attributePaths = {"customer", "customer.plan"})
    Page<Device> findAll(Pageable pageable);

    List<Device> findByStatus(Device.Status status);

    long countByStatus(Device.Status status);

    @Query("SELECT d.status, COUNT(d) FROM Device d GROUP BY d.status")
    List<Object[]> countByStatus();
}
