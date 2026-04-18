package com.example.planner.model;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "schedule_snapshots", indexes = {
        @Index(name = "idx_snapshot_month", columnList = "month_key"),
        @Index(name = "idx_snapshot_generated_date", columnList = "generated_date"),
        @Index(name = "idx_snapshot_generated_at", columnList = "generated_at")
})
public class ScheduleSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "month_key", nullable = false, length = 7)
    private String monthKey;

    @Column(name = "generated_at", nullable = false)
    private LocalDateTime generatedAt;

    @Column(name = "generated_date", nullable = false)
    private LocalDate generatedDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "schedule_type", nullable = false, length = 30)
    private ScheduleType scheduleType;

    @Column(name = "total_rows", nullable = false)
    private Integer totalRows;

    @Column(name = "part_count", nullable = false)
    private Integer partCount;

    @Column(name = "generated_for", length = 255)
    private String generatedFor;

    @Column(name = "part_names_summary", length = 1000)
    private String partNamesSummary;

    @Lob
    @Column(name = "print_payload_json", nullable = false, columnDefinition = "LONGTEXT")
    private String printPayloadJson;

    @Lob
    @Column(name = "schedule_rows_json", nullable = false, columnDefinition = "LONGTEXT")
    private String scheduleRowsJson;

    @OneToMany(mappedBy = "snapshot", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ScheduleSnapshotDate> targetDates = new ArrayList<>();

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getMonthKey() {
        return monthKey;
    }

    public void setMonthKey(String monthKey) {
        this.monthKey = monthKey;
    }

    public LocalDateTime getGeneratedAt() {
        return generatedAt;
    }

    public void setGeneratedAt(LocalDateTime generatedAt) {
        this.generatedAt = generatedAt;
    }

    public LocalDate getGeneratedDate() {
        return generatedDate;
    }

    public void setGeneratedDate(LocalDate generatedDate) {
        this.generatedDate = generatedDate;
    }

    public ScheduleType getScheduleType() {
        return scheduleType;
    }

    public void setScheduleType(ScheduleType scheduleType) {
        this.scheduleType = scheduleType;
    }

    public Integer getTotalRows() {
        return totalRows;
    }

    public void setTotalRows(Integer totalRows) {
        this.totalRows = totalRows;
    }

    public Integer getPartCount() {
        return partCount;
    }

    public void setPartCount(Integer partCount) {
        this.partCount = partCount;
    }

    public String getGeneratedFor() {
        return generatedFor;
    }

    public void setGeneratedFor(String generatedFor) {
        this.generatedFor = generatedFor;
    }

    public String getPartNamesSummary() {
        return partNamesSummary;
    }

    public void setPartNamesSummary(String partNamesSummary) {
        this.partNamesSummary = partNamesSummary;
    }

    public String getPrintPayloadJson() {
        return printPayloadJson;
    }

    public void setPrintPayloadJson(String printPayloadJson) {
        this.printPayloadJson = printPayloadJson;
    }

    public String getScheduleRowsJson() {
        return scheduleRowsJson;
    }

    public void setScheduleRowsJson(String scheduleRowsJson) {
        this.scheduleRowsJson = scheduleRowsJson;
    }

    public List<ScheduleSnapshotDate> getTargetDates() {
        return targetDates;
    }

    public void setTargetDates(List<ScheduleSnapshotDate> targetDates) {
        this.targetDates = targetDates;
    }

    public void addTargetDate(LocalDate targetDate) {
        ScheduleSnapshotDate relation = new ScheduleSnapshotDate();
        relation.setSnapshot(this);
        relation.setTargetDate(targetDate);
        this.targetDates.add(relation);
    }
}
