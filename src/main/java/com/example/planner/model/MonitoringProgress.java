package com.example.planner.model;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "monitoring_progress", uniqueConstraints = {
        @UniqueConstraint(name = "uk_monitoring_snapshot_part_date", columnNames = { "snapshot_id", "part_id", "target_date" })
}, indexes = {
        @Index(name = "idx_monitoring_snapshot", columnList = "snapshot_id"),
        @Index(name = "idx_monitoring_part_date", columnList = "part_id,target_date")
})
public class MonitoringProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "snapshot_id", nullable = false)
    private Long snapshotId;

    @Column(name = "part_id", nullable = false)
    private Long partId;

    @Column(name = "target_date", nullable = false)
    private LocalDate targetDate;

    @Column(name = "completed_qty", nullable = false)
    private Double completedQty;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getSnapshotId() {
        return snapshotId;
    }

    public void setSnapshotId(Long snapshotId) {
        this.snapshotId = snapshotId;
    }

    public Long getPartId() {
        return partId;
    }

    public void setPartId(Long partId) {
        this.partId = partId;
    }

    public LocalDate getTargetDate() {
        return targetDate;
    }

    public void setTargetDate(LocalDate targetDate) {
        this.targetDate = targetDate;
    }

    public Double getCompletedQty() {
        return completedQty;
    }

    public void setCompletedQty(Double completedQty) {
        this.completedQty = completedQty;
    }
}
