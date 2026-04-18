package com.example.planner.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public class PartScheduleRequest {
    @NotNull(message = "Part id is required")
    @Positive(message = "Part id must be greater than 0")
    private Long partId;

    @NotNull(message = "Quantity is required")
    @DecimalMin(value = "0.0", inclusive = false, message = "Quantity must be greater than 0")
    private Double qty;

    // Constructors
    public PartScheduleRequest() {
    }

    public PartScheduleRequest(Long partId, Double qty) {
        this.partId = partId;
        this.qty = qty;
    }

    // Getters/Setters
    public Long getPartId() {
        return partId;
    }

    public void setPartId(Long partId) {
        this.partId = partId;
    }

    public Double getQty() {
        return qty;
    }

    public void setQty(Double qty) {
        this.qty = qty;
    }
}
