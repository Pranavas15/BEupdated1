package com.example.planner.dto;

import com.example.planner.model.ScheduleType;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record ScheduleSnapshotSummaryDTO(
        Long id,
        String monthKey,
        LocalDate generatedDate,
        LocalDateTime generatedAt,
        ScheduleType scheduleType,
        Integer totalRows,
        Integer partCount,
        String generatedFor,
        String partNamesSummary) {
}
