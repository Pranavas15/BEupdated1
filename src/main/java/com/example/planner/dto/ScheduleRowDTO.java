package com.example.planner.dto;

import com.example.planner.model.ScheduleType;

import java.time.LocalDate;

public record ScheduleRowDTO(
        Long id,
        Long referenceId,
        ScheduleType type,
        String thickness,
        String partName,
        LocalDate targetDate,
        Double dailyQty,
        Double totalQty) {
}
