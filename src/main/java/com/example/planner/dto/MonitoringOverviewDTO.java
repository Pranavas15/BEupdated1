package com.example.planner.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record MonitoringOverviewDTO(
        Long snapshotId,
        LocalDate generatedDate,
        LocalDateTime generatedAt,
        String generatedFor,
        Integer totalRows,
        List<MonitoringPartDTO> parts,
        List<MonitoringDayDTO> days) {
}
