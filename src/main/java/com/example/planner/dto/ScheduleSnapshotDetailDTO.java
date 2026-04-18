package com.example.planner.dto;

import com.example.planner.model.ScheduleType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public record ScheduleSnapshotDetailDTO(
        Long id,
        String monthKey,
        LocalDate generatedDate,
        LocalDateTime generatedAt,
        ScheduleType scheduleType,
        Integer totalRows,
        Integer partCount,
        Map<String, Object> printPayload,
        List<ScheduleRowDTO> scheduleRows) {
}
