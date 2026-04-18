package com.example.planner.dto;

import java.time.LocalDate;
import java.util.List;

public record MonitoringDayDTO(
        LocalDate targetDate,
        String dayLabel,
        Integer workingDay,
        List<MonitoringCellDTO> cells) {
}
