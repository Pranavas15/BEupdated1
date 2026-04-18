package com.example.planner.controller;

import com.example.planner.dto.MonitoringOverviewDTO;
import com.example.planner.dto.MonitoringProgressUpdateRequest;
import com.example.planner.service.MonitoringService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/monitoring")
public class MonitoringController {

    private final MonitoringService monitoringService;

    public MonitoringController(MonitoringService monitoringService) {
        this.monitoringService = monitoringService;
    }

    @GetMapping
    public ResponseEntity<MonitoringOverviewDTO> getLatestOverview(
            @RequestParam(required = false) Long snapshotId) {
        return ResponseEntity.ok(monitoringService.getOverview(snapshotId));
    }

    @PostMapping("/progress")
    public ResponseEntity<MonitoringOverviewDTO> updateProgress(
            @RequestBody @Valid MonitoringProgressUpdateRequest request) {
        return ResponseEntity.ok(monitoringService.updateProgress(request));
    }
}
