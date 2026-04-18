package com.example.planner.model;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "schedules",
        uniqueConstraints = @UniqueConstraint(name = "uk_schedule_ref_type_date",
                columnNames = { "reference_id", "schedule_type", "target_date" }),
        indexes = {
                @Index(name = "idx_schedule_reference_type", columnList = "reference_id,schedule_type"),
                @Index(name = "idx_schedule_date", columnList = "target_date"),
                @Index(name = "idx_schedule_thickness_type", columnList = "thickness,schedule_type")
        })
public class Schedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reference_id", nullable = false)
    private Long referenceId; // partId or subpartId

    @Enumerated(EnumType.STRING)
    @Column(name = "schedule_type", nullable = false, length = 30)
    private ScheduleType type;

    @Column(name = "thickness", length = 50)
    private String thickness;

    @Column(name = "part_name", nullable = false, length = 120)
    private String partName;

    @Column(name = "target_date", nullable = false)
    private LocalDate targetDate;

    @Column(name = "daily_qty", nullable = false)
    private Double dailyQty;

    @Column(name = "total_qty", nullable = false)
    private Double totalQty;

    public Schedule() {
    }

    public Schedule(Long referenceId, ScheduleType type, String thickness, String partName, LocalDate targetDate,
            Double dailyQty, Double totalQty) {
        this.referenceId = referenceId;
        this.type = type;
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

    public ScheduleType getType() {
        return type;
    }

    public void setType(ScheduleType type) {
        this.type = type;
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
