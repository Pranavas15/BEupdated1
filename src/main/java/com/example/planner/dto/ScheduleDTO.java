package com.example.planner.dto;

import java.time.LocalDate;

public class ScheduleDTO {
    private Long id;
    private Long referenceId;
    private String scheduleType;
    private String thickness;
    private String partName;
    private LocalDate targetDate;
    private Double dailyQty;
    private Double totalQty;

    public ScheduleDTO() {
    }

    // Constructor from entity
    public ScheduleDTO(Long referenceId, String scheduleType, String thickness, String partName, LocalDate targetDate,
            Double dailyQty, Double totalQty) {
        this.referenceId = referenceId;
        this.scheduleType = scheduleType;
        this.thickness = thickness;
        this.partName = partName;
        this.targetDate = targetDate;
        this.dailyQty = dailyQty;
        this.totalQty = totalQty;
    }

    // Getters/Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getReferenceId() {
        return referenceId;
    }

    public void setReferenceId(Long referenceId) {
        this.referenceId = referenceId;
    }

    public String getScheduleType() {
        return scheduleType;
    }

    public void setScheduleType(String scheduleType) {
        this.scheduleType = scheduleType;
    }

    public String getThickness() {
        return thickness;
    }

    public void setThickness(String thickness) {
        this.thickness = thickness;
    }

    public String getPartName() {
        return partName;
    }

    public void setPartName(String partName) {
        this.partName = partName;
    }

    public LocalDate getTargetDate() {
        return targetDate;
    }

    public void setTargetDate(LocalDate targetDate) {
        this.targetDate = targetDate;
    }

    public Double getDailyQty() {
        return dailyQty;
    }

    public void setDailyQty(Double dailyQty) {
        this.dailyQty = dailyQty;
    }

    public Double getTotalQty() {
        return totalQty;
    }

    public void setTotalQty(Double totalQty) {
        this.totalQty = totalQty;
    }
}
