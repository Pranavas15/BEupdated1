package com.example.planner.dto;

public record MonitoringCellDTO(
        Long partId,
        String partName,
        String partNumber,
        Double plannedQty,
        Double completedQty) {
}
