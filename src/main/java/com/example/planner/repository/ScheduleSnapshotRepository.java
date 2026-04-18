package com.example.planner.repository;

import com.example.planner.model.ScheduleSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ScheduleSnapshotRepository extends JpaRepository<ScheduleSnapshot, Long> {
    List<ScheduleSnapshot> findByMonthKeyOrderByGeneratedAtDesc(String monthKey);

    List<ScheduleSnapshot> findByGeneratedDateOrderByGeneratedAtDesc(LocalDate generatedDate);

    List<ScheduleSnapshot> findDistinctByTargetDatesTargetDateOrderByGeneratedAtDesc(LocalDate targetDate);

    Optional<ScheduleSnapshot> findTopByGeneratedForOrderByGeneratedAtDesc(String generatedFor);
}
