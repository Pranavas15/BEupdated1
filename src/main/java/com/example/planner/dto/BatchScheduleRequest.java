package com.example.planner.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public class BatchScheduleRequest {
    @NotNull(message = "Start date is required")
    private LocalDate startDate;

    @NotNull(message = "Working days are required")
    @Min(value = 1, message = "Working days must be at least 1")
    @Max(value = 365, message = "Working days cannot exceed 365")
    private Integer workingDays;

    @NotEmpty(message = "Part schedules must not be empty")
    @Valid
    private List<PartScheduleRequest> partSchedules;

    public BatchScheduleRequest() {
    }

    public BatchScheduleRequest(LocalDate startDate, Integer workingDays, List<PartScheduleRequest> partSchedules) {
        this.startDate = startDate;
        this.workingDays = workingDays;
        this.partSchedules = partSchedules;
    }

    // Getters/Setters
    public LocalDate getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDate startDate) {
        this.startDate = startDate;
    }

    public Integer getWorkingDays() {
        return workingDays;
    }

    public void setWorkingDays(Integer workingDays) {
        this.workingDays = workingDays;
    }

    public List<PartScheduleRequest> getPartSchedules() {
        return partSchedules;
    }

    public void setPartSchedules(List<PartScheduleRequest> partSchedules) {
        this.partSchedules = partSchedules;
    }
}
