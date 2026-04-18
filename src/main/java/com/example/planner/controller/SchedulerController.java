package com.example.planner.controller;

import com.example.planner.dto.BatchScheduleRequest;
import com.example.planner.dto.ScheduleRequest;
import com.example.planner.dto.ScheduleSnapshotDetailDTO;
import com.example.planner.dto.ScheduleSnapshotSummaryDTO;
import com.example.planner.model.Schedule;
import com.example.planner.service.SchedulerService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import com.example.planner.dto.ThicknessBatchRequest;

@RestController
@RequestMapping("/api/schedules")
@Validated
public class SchedulerController {

    private final SchedulerService schedulerService;

    public SchedulerController(SchedulerService schedulerService) {
        this.schedulerService = schedulerService;
    }

    @PostMapping("/parts/{partId}")
    public ResponseEntity<List<Schedule>> generatePartSchedule(@PathVariable @Positive Long partId,
            @RequestBody @Valid ScheduleRequest request) {
        List<Schedule> schedules = schedulerService.generatePartSchedule(partId, request);
        return ResponseEntity.ok(schedules);
    }

    @PostMapping("/subparts/{partId}")
    public ResponseEntity<List<Schedule>> generateSubpartSchedule(@PathVariable @Positive Long partId,
            @RequestBody @Valid ScheduleRequest request) {
        List<Schedule> schedules = schedulerService.generateSubpartSchedule(partId, request);
        return ResponseEntity.ok(schedules);
    }

    @PostMapping("/parts/thickness/{thickness}")
    public ResponseEntity<List<Schedule>> generateThicknessPartSchedule(@PathVariable @NotBlank String thickness,
            @RequestBody @Valid ScheduleRequest request) {
        List<Schedule> schedules = schedulerService.generateThicknessPartSchedule(thickness, request);
        return ResponseEntity.ok(schedules);
    }

    @PostMapping("/thickness/batch")
    public ResponseEntity<List<Schedule>> generateThicknessBatchSchedules(
            @RequestBody @Valid ThicknessBatchRequest request) {
        List<Schedule> schedules = schedulerService.generateThicknessBatchSchedules(request);
        return ResponseEntity.ok(schedules);
    }

    @PostMapping("/batch")
    public ResponseEntity<List<Schedule>> generateBatchSchedules(@RequestBody @Valid BatchScheduleRequest request) {
        List<Schedule> schedules = schedulerService.generateBatchSchedules(request);
        return ResponseEntity.ok(schedules);
    }

    @PostMapping("/main-parts/batch")
    public ResponseEntity<List<Schedule>> generateMainPartsBatchSchedules(
            @RequestBody @Valid BatchScheduleRequest request) {
        List<Schedule> schedules = schedulerService.generateMainPartsBatchSchedules(request);
        return ResponseEntity.ok(schedules);
    }

    @GetMapping("/export")
    public ResponseEntity<Map<String, String>> exportSchedulesToExcel() {
        String filePath = schedulerService.exportSchedulesToExcel();
        return ResponseEntity.ok(Map.of(
                "message", "Excel generated successfully in project folder",
                "filePath", filePath));
    }

    @GetMapping("/snapshots")
    public ResponseEntity<List<ScheduleSnapshotSummaryDTO>> getSnapshots(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) LocalDate generatedDate) {
        if (generatedDate != null) {
            return ResponseEntity.ok(schedulerService.getSnapshotsByGeneratedDate(generatedDate));
        }
        if (month == null || month.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(schedulerService.getSnapshotsByMonth(month));
    }

    @GetMapping("/snapshots/by-target-date")
    public ResponseEntity<List<ScheduleSnapshotSummaryDTO>> getSnapshotsByTargetDate(
            @RequestParam LocalDate date) {
        return ResponseEntity.ok(schedulerService.getSnapshotsByTargetDate(date));
    }

    @GetMapping("/snapshots/{snapshotId}")
    public ResponseEntity<ScheduleSnapshotDetailDTO> getSnapshotDetail(@PathVariable Long snapshotId) {
        return ResponseEntity.ok(schedulerService.getSnapshotDetail(snapshotId));
    }
}
