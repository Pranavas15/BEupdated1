package com.example.planner.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public class ScheduleRequest {
    @NotNull(message = "Quantity is required")
    @DecimalMin(value = "0.0", inclusive = false, message = "Quantity must be greater than 0")
    private Double qty;

    @NotNull(message = "Start date is required")
    private LocalDate startDate;

    @NotNull(message = "Working days are required")
    @Min(value = 1, message = "Working days must be at least 1")
    @Max(value = 365, message = "Working days cannot exceed 365")
    private Integer workingDays;

    public ScheduleRequest() {
    }

    public ScheduleRequest(Double qty, LocalDate startDate, Integer workingDays) {
        this.qty = qty;
        this.startDate = startDate;
        this.workingDays = workingDays;
    }

    // Getters/Setters
    public Double getQty() {
        return qty;
    }

    public void setQty(Double qty) {
        this.qty = qty;
    }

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
}
