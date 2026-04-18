package com.example.planner.model;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "schedule_snapshot_dates", uniqueConstraints = {
        @UniqueConstraint(name = "uk_snapshot_target_date", columnNames = { "snapshot_id", "target_date" })
}, indexes = {
        @Index(name = "idx_snapshot_date", columnList = "target_date")
})
public class ScheduleSnapshotDate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "snapshot_id", nullable = false)
    private ScheduleSnapshot snapshot;

    @Column(name = "target_date", nullable = false)
    private LocalDate targetDate;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public ScheduleSnapshot getSnapshot() {
        return snapshot;
    }

    public void setSnapshot(ScheduleSnapshot snapshot) {
        this.snapshot = snapshot;
    }

    public LocalDate getTargetDate() {
        return targetDate;
    }

    public void setTargetDate(LocalDate targetDate) {
        this.targetDate = targetDate;
    }
}
