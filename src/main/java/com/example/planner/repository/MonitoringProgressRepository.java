package com.example.planner.repository;

import com.example.planner.model.MonitoringProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MonitoringProgressRepository extends JpaRepository<MonitoringProgress, Long> {
    List<MonitoringProgress> findBySnapshotIdOrderByTargetDateAscPartIdAsc(Long snapshotId);

    Optional<MonitoringProgress> findBySnapshotIdAndPartIdAndTargetDate(Long snapshotId, Long partId, LocalDate targetDate);
}
