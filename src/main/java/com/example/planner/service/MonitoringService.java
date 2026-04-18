package com.example.planner.service;

import com.example.planner.dto.MonitoringCellDTO;
import com.example.planner.dto.MonitoringDayDTO;
import com.example.planner.dto.MonitoringOverviewDTO;
import com.example.planner.dto.MonitoringPartDTO;
import com.example.planner.dto.MonitoringProgressUpdateRequest;
import com.example.planner.dto.ScheduleRowDTO;
import com.example.planner.exception.BadRequestException;
import com.example.planner.exception.ResourceNotFoundException;
import com.example.planner.model.MonitoringProgress;
import com.example.planner.model.Part;
import com.example.planner.model.ScheduleSnapshot;
import com.example.planner.repository.MonitoringProgressRepository;
import com.example.planner.repository.PartRepository;
import com.example.planner.repository.ScheduleSnapshotRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.TextStyle;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class MonitoringService {
    private static final String MAIN_PARTS_SCHEDULE = "Main Parts Schedule";

    private final ScheduleSnapshotRepository scheduleSnapshotRepository;
    private final MonitoringProgressRepository monitoringProgressRepository;
    private final PartRepository partRepository;
    private final ObjectMapper objectMapper;

    public MonitoringService(
            ScheduleSnapshotRepository scheduleSnapshotRepository,
            MonitoringProgressRepository monitoringProgressRepository,
            PartRepository partRepository,
            ObjectMapper objectMapper) {
        this.scheduleSnapshotRepository = scheduleSnapshotRepository;
        this.monitoringProgressRepository = monitoringProgressRepository;
        this.partRepository = partRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public MonitoringOverviewDTO getLatestOverview() {
        return getOverview(null);
    }

    @Transactional(readOnly = true)
    public MonitoringOverviewDTO getOverview(Long snapshotId) {
        ScheduleSnapshot snapshot;
        if (snapshotId != null) {
            snapshot = scheduleSnapshotRepository.findById(snapshotId)
                    .orElseThrow(() -> new ResourceNotFoundException("Schedule snapshot not found: " + snapshotId));
        } else {
            snapshot = scheduleSnapshotRepository.findTopByGeneratedForOrderByGeneratedAtDesc(MAIN_PARTS_SCHEDULE)
                    .orElseThrow(() -> new ResourceNotFoundException("No main-parts schedule snapshot found"));
        }
        if (!MAIN_PARTS_SCHEDULE.equalsIgnoreCase(String.valueOf(snapshot.getGeneratedFor()))) {
            throw new BadRequestException("Monitoring can only open main-parts schedules");
        }
        return buildOverview(snapshot);
    }

    @Transactional
    public MonitoringOverviewDTO updateProgress(MonitoringProgressUpdateRequest request) {
        ScheduleSnapshot snapshot = scheduleSnapshotRepository.findById(request.getSnapshotId())
                .orElseThrow(() -> new ResourceNotFoundException("Schedule snapshot not found: " + request.getSnapshotId()));

        validateProgressRequest(snapshot, request);

        MonitoringProgress progress = monitoringProgressRepository
                .findBySnapshotIdAndPartIdAndTargetDate(request.getSnapshotId(), request.getPartId(), request.getTargetDate())
                .orElseGet(MonitoringProgress::new);

        progress.setSnapshotId(request.getSnapshotId());
        progress.setPartId(request.getPartId());
        progress.setTargetDate(request.getTargetDate());
        progress.setCompletedQty(round(request.getCompletedQty()));
        monitoringProgressRepository.save(progress);

        return buildOverview(snapshot);
    }

    private MonitoringOverviewDTO buildOverview(ScheduleSnapshot snapshot) {
        List<ScheduleRowDTO> rows = readRows(snapshot);
        Map<Long, Part> partsById = partRepository.findAllById(
                rows.stream().map(ScheduleRowDTO::referenceId).collect(Collectors.toSet()))
                .stream()
                .collect(Collectors.toMap(Part::getId, part -> part));
        Map<ProgressKey, Double> completedByKey = monitoringProgressRepository.findBySnapshotIdOrderByTargetDateAscPartIdAsc(snapshot.getId())
                .stream()
                .collect(Collectors.toMap(
                        progress -> new ProgressKey(progress.getPartId(), progress.getTargetDate()),
                        progress -> round(progress.getCompletedQty()),
                        (left, right) -> right,
                        LinkedHashMap::new));

        Map<LocalDate, Map<Long, Double>> plannedByDatePart = new LinkedHashMap<>();
        for (ScheduleRowDTO row : rows.stream()
                .sorted(Comparator.comparing(ScheduleRowDTO::targetDate).thenComparing(ScheduleRowDTO::referenceId))
                .toList()) {
            plannedByDatePart
                    .computeIfAbsent(row.targetDate(), ignored -> new LinkedHashMap<>())
                    .merge(row.referenceId(), round(row.dailyQty() != null ? row.dailyQty() : 0.0), Double::sum);
        }

        List<Long> orderedPartIds = rows.stream()
                .map(ScheduleRowDTO::referenceId)
                .distinct()
                .sorted(Comparator.comparing(id -> {
                    Part part = partsById.get(id);
                    return part != null && part.getPartNumber() != null ? part.getPartNumber() : "";
                }, String.CASE_INSENSITIVE_ORDER))
                .toList();

        List<MonitoringPartDTO> parts = orderedPartIds.stream()
                .map(partId -> {
                    Part part = partsById.get(partId);
                    double totalPlanned = rows.stream()
                            .filter(row -> partId.equals(row.referenceId()))
                            .mapToDouble(row -> row.dailyQty() != null ? row.dailyQty() : 0.0)
                            .sum();
                    double totalCompleted = completedByKey.entrySet().stream()
                            .filter(entry -> partId.equals(entry.getKey().partId()))
                            .mapToDouble(Map.Entry::getValue)
                            .sum();
                    return new MonitoringPartDTO(
                            partId,
                            part != null ? part.getName() : "Part " + partId,
                            part != null && part.getPartNumber() != null ? part.getPartNumber() : "Part " + partId,
                            round(totalPlanned),
                            round(totalCompleted));
                })
                .toList();

        List<MonitoringDayDTO> days = new ArrayList<>();
        int workingDay = 1;
        for (Map.Entry<LocalDate, Map<Long, Double>> entry : plannedByDatePart.entrySet()) {
            LocalDate date = entry.getKey();
            Map<Long, Double> plannedByPart = entry.getValue();
            List<MonitoringCellDTO> cells = orderedPartIds.stream()
                    .map(partId -> {
                        Part part = partsById.get(partId);
                        return new MonitoringCellDTO(
                                partId,
                                part != null ? part.getName() : "Part " + partId,
                                part != null && part.getPartNumber() != null ? part.getPartNumber() : "Part " + partId,
                                round(plannedByPart.getOrDefault(partId, 0.0)),
                                round(completedByKey.getOrDefault(new ProgressKey(partId, date), 0.0)));
                    })
                    .toList();
            days.add(new MonitoringDayDTO(
                    date,
                    date.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH),
                    workingDay++,
                    cells));
        }

        return new MonitoringOverviewDTO(
                snapshot.getId(),
                snapshot.getGeneratedDate(),
                snapshot.getGeneratedAt(),
                snapshot.getGeneratedFor(),
                snapshot.getTotalRows(),
                parts,
                days);
    }

    private List<ScheduleRowDTO> readRows(ScheduleSnapshot snapshot) {
        try {
            return objectMapper.readValue(snapshot.getScheduleRowsJson(), new TypeReference<List<ScheduleRowDTO>>() {
            });
        } catch (JsonProcessingException ex) {
            throw new BadRequestException("Failed to read monitoring snapshot payload");
        }
    }

    private void validateProgressRequest(ScheduleSnapshot snapshot, MonitoringProgressUpdateRequest request) {
        if (!MAIN_PARTS_SCHEDULE.equalsIgnoreCase(String.valueOf(snapshot.getGeneratedFor()))) {
            throw new BadRequestException("Monitoring can only update main-parts schedules");
        }

        Set<ProgressKey> validKeys = readRows(snapshot).stream()
                .map(row -> new ProgressKey(row.referenceId(), row.targetDate()))
                .collect(Collectors.toSet());
        ProgressKey key = new ProgressKey(request.getPartId(), request.getTargetDate());
        if (!validKeys.contains(key)) {
            throw new BadRequestException("Selected part/date is not present in the monitoring schedule");
        }
    }

    private double round(Double value) {
        double numeric = value != null ? value : 0.0;
        return Math.round(numeric * 1000.0) / 1000.0;
    }

    private record ProgressKey(Long partId, LocalDate targetDate) {
    }
}
