package com.example.planner.dto;

public record MonitoringPartDTO(
        Long partId,
        String partName,
        String partNumber,
        Double totalPlannedQty,
        Double totalCompletedQty) {
}
