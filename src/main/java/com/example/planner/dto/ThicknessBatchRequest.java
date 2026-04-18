package com.example.planner.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public class ThicknessBatchRequest {
    @NotBlank(message = "Thickness is required")
    @Size(max = 50, message = "Thickness must be at most 50 characters")
    private String thickness;

    @NotNull(message = "Start date is required")
    private LocalDate startDate;

    @NotNull(message = "Working days are required")
    @Min(value = 1, message = "Working days must be at least 1")
    @Max(value = 365, message = "Working days cannot exceed 365")
    private Integer workingDays;

    @NotEmpty(message = "Part quantities must not be empty")
    @Valid
    private List<ThicknessPartQty> partQtys;

    public ThicknessBatchRequest() {
    }

    public ThicknessBatchRequest(String thickness, LocalDate startDate, Integer workingDays,
            List<ThicknessPartQty> partQtys) {
        this.thickness = thickness;
        this.startDate = startDate;
        this.workingDays = workingDays;
        this.partQtys = partQtys;
    }

    // Getters/Setters
    public String getThickness() {
        return thickness;
    }

    public void setThickness(String thickness) {
        this.thickness = thickness;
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

    public List<ThicknessPartQty> getPartQtys() {
        return partQtys;
    }

    public void setPartQtys(List<ThicknessPartQty> partQtys) {
        this.partQtys = partQtys;
    }
}
