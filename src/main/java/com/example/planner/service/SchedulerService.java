package com.example.planner.service;

import com.example.planner.dto.BatchScheduleRequest;
import com.example.planner.dto.PartScheduleRequest;
import com.example.planner.dto.ScheduleRequest;
import com.example.planner.dto.ScheduleRowDTO;
import com.example.planner.dto.ScheduleSnapshotDetailDTO;
import com.example.planner.dto.ScheduleSnapshotSummaryDTO;
import com.example.planner.dto.ThicknessBatchRequest;
import com.example.planner.dto.ThicknessPartQty;
import com.example.planner.exception.BadRequestException;
import com.example.planner.exception.ExportException;
import com.example.planner.exception.ResourceNotFoundException;
import com.example.planner.model.Part;
import com.example.planner.model.Schedule;
import com.example.planner.model.ScheduleSnapshot;
import com.example.planner.model.ScheduleType;
import com.example.planner.repository.PartRepository;
import com.example.planner.repository.ScheduleRepository;
import com.example.planner.repository.ScheduleSnapshotRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.FileOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.time.LocalDateTime;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.LinkedList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class SchedulerService {

    private final ScheduleRepository scheduleRepository;
    private final ScheduleSnapshotRepository scheduleSnapshotRepository;
    private final PartRepository partRepository;
    private final ObjectMapper objectMapper;

    private final Map<String, String> jobStatus = new ConcurrentHashMap<>();
    private final Map<String, Object> jobResults = new ConcurrentHashMap<>();

    public SchedulerService(ScheduleRepository scheduleRepository,
            ScheduleSnapshotRepository scheduleSnapshotRepository,
            PartRepository partRepository,
            ObjectMapper objectMapper) {
        this.scheduleRepository = scheduleRepository;
        this.scheduleSnapshotRepository = scheduleSnapshotRepository;
        this.partRepository = partRepository;
        this.objectMapper = objectMapper;
    }

    public String createJob() {
        String jobId = UUID.randomUUID().toString();
        jobStatus.put(jobId, "PROCESSING");
        return jobId;
    }

    public String getJobStatus(String jobId) {
        return jobStatus.getOrDefault(jobId, "FAILED");
    }

    public Object getJobResult(String jobId) {
        return jobResults.get(jobId);
    }

    @Async
    public void generateBatchSchedulesAsync(String jobId, BatchScheduleRequest request) {
        try {
            List<Schedule> result = generateBatchSchedules(request);
            jobResults.put(jobId, result);
            jobStatus.put(jobId, "COMPLETED");
        } catch (Exception e) {
            jobResults.put(jobId, e.getMessage());
            jobStatus.put(jobId, "FAILED");
        }
    }

    @Async
    public void generateSubpartScheduleAsync(String jobId, Long partId, ScheduleRequest request) {
        try {
            List<Schedule> result = generateSubpartSchedule(partId, request);
            jobResults.put(jobId, result);
            jobStatus.put(jobId, "COMPLETED");
        } catch (Exception e) {
            jobResults.put(jobId, e.getMessage());
            jobStatus.put(jobId, "FAILED");
        }
    }

    @Transactional(readOnly = true)
    public String exportSchedulesToExcel() {
        List<Schedule> schedules = scheduleRepository.findAllByOrderByTargetDateAscIdAsc();
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss"));
        String fileName = "schedules_" + timestamp + ".xlsx";
        Path outputPath = Paths.get(System.getProperty("user.dir"), fileName);

        try (Workbook workbook = new XSSFWorkbook();
                FileOutputStream outputStream = new FileOutputStream(outputPath.toFile())) {
            Sheet sheet = workbook.createSheet("Schedules");
            Map<LocalDate, Map<String, Double>> rowsByDate = new TreeMap<>();
            LinkedHashSet<String> partNames = new LinkedHashSet<>();

            for (Schedule schedule : schedules) {
                if (schedule.getTargetDate() == null || schedule.getPartName() == null
                        || schedule.getPartName().isBlank()) {
                    continue;
                }
                rowsByDate.computeIfAbsent(schedule.getTargetDate(), d -> new HashMap<>())
                        .merge(schedule.getPartName(), schedule.getDailyQty() != null ? schedule.getDailyQty() : 0.0,
                                Double::sum);
                partNames.add(schedule.getPartName());
            }

            List<String> orderedPartNames = partNames.stream().sorted(String.CASE_INSENSITIVE_ORDER).toList();
            DateTimeFormatter dateFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy");

            Row headerRow = sheet.createRow(0);
            headerRow.createCell(0).setCellValue("Date");
            headerRow.createCell(1).setCellValue("Day");
            headerRow.createCell(2).setCellValue("Working Day");
            for (int i = 0; i < orderedPartNames.size(); i++) {
                headerRow.createCell(3 + i).setCellValue(orderedPartNames.get(i));
            }

            int rowIndex = 1;
            int workingDay = 1;
            for (Map.Entry<LocalDate, Map<String, Double>> entry : rowsByDate.entrySet()) {
                LocalDate date = entry.getKey();
                Map<String, Double> qtyByPart = entry.getValue();

                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(date.format(dateFormatter));
                row.createCell(1).setCellValue(date.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH));
                row.createCell(2).setCellValue(workingDay++);

                for (int i = 0; i < orderedPartNames.size(); i++) {
                    Double qty = qtyByPart.get(orderedPartNames.get(i));
                    if (qty != null) {
                        row.createCell(3 + i).setCellValue(qty);
                    }
                }
            }

            int totalColumns = 3 + orderedPartNames.size();
            for (int i = 0; i < totalColumns; i++) {
                sheet.autoSizeColumn(i);
            }

            workbook.write(outputStream);
            return outputPath.toAbsolutePath().toString();
        } catch (IOException e) {
            throw new ExportException("Failed to export schedules to Excel", e);
        }
    }

    @Transactional
    public List<Schedule> generatePartSchedule(Long partId, ScheduleRequest request) {
        validateScheduleRequest(request);
        clearPreviousSchedules();
        Part parent = findPartOrThrow(partId);
        Map<Long, PlannedSubpart> plannedSubparts = new LinkedHashMap<>();
        collectPlannedSubparts(parent, request.getQty(), plannedSubparts);

        List<Schedule> schedules;
        if (plannedSubparts.isEmpty()) {
            // Fallback: if no subparts exist, schedule the parent itself.
            schedules = buildSchedules(parent, request, ScheduleType.PART);
        } else {
            schedules = new ArrayList<>();
            for (PlannedSubpart planned : plannedSubparts.values()) {
                ScheduleRequest subpartRequest = new ScheduleRequest(
                        planned.requiredQty(),
                        request.getStartDate(),
                        request.getWorkingDays());
                schedules.addAll(buildSchedules(planned.part(), subpartRequest, ScheduleType.SUBPART));
            }
        }

        List<Schedule> saved = scheduleRepository.saveAll(schedules);
        createSnapshot(saved, ScheduleType.PART, parent.getName());
        return saved;
    }

    private List<Schedule> buildSchedules(Part part, ScheduleRequest request, ScheduleType type) {
        return buildSchedules(part, request, type, false);
    }

    private List<Schedule> buildSchedules(Part part, ScheduleRequest request, ScheduleType type, boolean wholeUnitsOnly) {
        List<LocalDate> dates = generateScheduleDates(request.getStartDate(), request.getWorkingDays());
        List<Double> dailyQuantities = wholeUnitsOnly
                ? splitWholeUnitQuantities(request.getQty(), dates.size())
                : splitDailyQuantities(request.getQty(), dates.size());
        List<Schedule> schedules = new ArrayList<>(dates.size());
        double totalQty = round(request.getQty());

        for (int i = 0; i < dates.size(); i++) {
            Schedule schedule = new Schedule(part.getId(), type, part.getThickness(), part.getName(), dates.get(i),
                    dailyQuantities.get(i), totalQty);
            schedules.add(schedule);
        }
        return schedules;
    }

    @Transactional
    public List<Schedule> generateSubpartSchedule(Long partId, ScheduleRequest request) {
        validateScheduleRequest(request);
        clearPreviousSchedules();

        Part parent = findPartOrThrow(partId);
        List<Part> subparts = parent.getSubparts() != null ? parent.getSubparts() : List.of();
        if (subparts.isEmpty()) {
            return List.of();
        }

        List<Schedule> schedules = new ArrayList<>();
        for (Part subpart : subparts) {
            schedules.addAll(buildSchedules(subpart, request, ScheduleType.SUBPART));
        }
        List<Schedule> saved = scheduleRepository.saveAll(schedules);
        createSnapshot(saved, ScheduleType.SUBPART, "Subparts of " + parent.getName());
        return saved;
    }

    @Transactional
    public List<Schedule> generateThicknessPartSchedule(String thickness, ScheduleRequest request) {
        validateScheduleRequest(request);
        clearPreviousSchedules();
        String normalizedThickness = normalizeThickness(thickness);
        List<Part> parts = partRepository.findByThicknessIgnoreCase(normalizedThickness);
        if (parts.isEmpty()) {
            return List.of();
        }

        List<Schedule> schedules = new ArrayList<>();
        for (Part part : parts) {
            schedules.addAll(buildSchedules(part, request, ScheduleType.PART));
        }
        List<Schedule> saved = scheduleRepository.saveAll(schedules);
        createSnapshot(saved, ScheduleType.PART, "Thickness " + normalizedThickness);
        return saved;
    }

    @Transactional
    public List<Schedule> generateBatchSchedules(BatchScheduleRequest request) {
        return generateBatchSchedulesInternal(request, "Batch Schedule");
    }

    @Transactional
    public List<Schedule> generateMainPartsBatchSchedules(BatchScheduleRequest request) {
        return generateBatchSchedulesInternal(request, "Main Parts Schedule", true);
    }

    private List<Schedule> generateBatchSchedulesInternal(BatchScheduleRequest request, String generatedFor) {
        return generateBatchSchedulesInternal(request, generatedFor, false);
    }

    private List<Schedule> generateBatchSchedulesInternal(
            BatchScheduleRequest request,
            String generatedFor,
            boolean wholeUnitsOnly) {
        ScheduleRequest baseRequest = new ScheduleRequest(1.0, request.getStartDate(), request.getWorkingDays());
        validateScheduleRequest(baseRequest);
        clearPreviousSchedules();

        List<Long> partIds = request.getPartSchedules().stream()
                .map(PartScheduleRequest::getPartId)
                .distinct()
                .toList();

        Map<Long, Part> partsById = findPartsById(partIds);
        List<Schedule> schedules = new ArrayList<>();

        for (PartScheduleRequest item : request.getPartSchedules()) {
            Part part = partsById.get(item.getPartId());
            if (part == null) {
                throw new ResourceNotFoundException("Part not found: " + item.getPartId());
            }
            if (wholeUnitsOnly && !isWholeNumber(item.getQty())) {
                throw new BadRequestException("Main-parts schedule quantities must be whole numbers");
            }
            ScheduleRequest scheduleRequest = new ScheduleRequest(item.getQty(), request.getStartDate(),
                    request.getWorkingDays());
            validateScheduleRequest(scheduleRequest);
            schedules.addAll(buildSchedules(part, scheduleRequest, ScheduleType.PART, wholeUnitsOnly));
        }
        List<Schedule> saved = scheduleRepository.saveAll(schedules);
        createSnapshot(saved, ScheduleType.PART, generatedFor);
        return saved;
    }

    @Transactional
    public List<Schedule> generateThicknessBatchSchedules(ThicknessBatchRequest request) {
        String normalizedThickness = normalizeThickness(request.getThickness());
        ScheduleRequest baseRequest = new ScheduleRequest(1.0, request.getStartDate(), request.getWorkingDays());
        validateScheduleRequest(baseRequest);
        clearPreviousSchedules();

        List<Long> partIds = request.getPartQtys().stream()
                .map(ThicknessPartQty::getPartId)
                .distinct()
                .toList();

        Map<Long, Part> partsById = findPartsById(partIds);
        List<Schedule> schedules = new ArrayList<>();
        for (ThicknessPartQty tpq : request.getPartQtys()) {
            Part part = partsById.get(tpq.getPartId());
            // Skip parts that do not exist or do not match the requested thickness.
            if (part == null || part.getThickness() == null
                    || !normalizedThickness.equalsIgnoreCase(part.getThickness().trim())) {
                continue;
            }

            ScheduleRequest scheduleRequest = new ScheduleRequest(tpq.getQty(), request.getStartDate(),
                    request.getWorkingDays());
            validateScheduleRequest(scheduleRequest);
            schedules.addAll(buildSchedules(part, scheduleRequest, ScheduleType.PART));
        }

        List<Schedule> saved = scheduleRepository.saveAll(schedules);
        createSnapshot(saved, ScheduleType.PART, "Thickness Batch " + normalizedThickness);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<ScheduleSnapshotSummaryDTO> getSnapshotsByMonth(String month) {
        YearMonth parsedMonth = parseMonth(month);
        return scheduleSnapshotRepository.findByMonthKeyOrderByGeneratedAtDesc(parsedMonth.toString()).stream()
                .map(this::toSummaryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ScheduleSnapshotSummaryDTO> getSnapshotsByGeneratedDate(LocalDate generatedDate) {
        return scheduleSnapshotRepository.findByGeneratedDateOrderByGeneratedAtDesc(generatedDate).stream()
                .map(this::toSummaryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ScheduleSnapshotSummaryDTO> getSnapshotsByTargetDate(LocalDate targetDate) {
        return scheduleSnapshotRepository.findDistinctByTargetDatesTargetDateOrderByGeneratedAtDesc(targetDate).stream()
                .map(this::toSummaryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public ScheduleSnapshotDetailDTO getSnapshotDetail(Long snapshotId) {
        ScheduleSnapshot snapshot = scheduleSnapshotRepository.findById(snapshotId)
                .orElseThrow(() -> new ResourceNotFoundException("Schedule snapshot not found: " + snapshotId));

        try {
            Map<String, Object> payload = objectMapper.readValue(snapshot.getPrintPayloadJson(),
                    new TypeReference<Map<String, Object>>() {
                    });
            List<ScheduleRowDTO> rows = objectMapper.readValue(snapshot.getScheduleRowsJson(),
                    new TypeReference<List<ScheduleRowDTO>>() {
                    });

            return new ScheduleSnapshotDetailDTO(
                    snapshot.getId(),
                    snapshot.getMonthKey(),
                    snapshot.getGeneratedDate(),
                    snapshot.getGeneratedAt(),
                    snapshot.getScheduleType(),
                    snapshot.getTotalRows(),
                    snapshot.getPartCount(),
                    payload,
                    rows);
        } catch (JsonProcessingException ex) {
            throw new BadRequestException("Failed to read snapshot payload for snapshot: " + snapshotId);
        }
    }

    private boolean isHoliday(LocalDate date) {
        return date.getDayOfWeek() == DayOfWeek.THURSDAY || date.getDayOfWeek() == DayOfWeek.SUNDAY;
    }

    private List<LocalDate> generateScheduleDates(LocalDate start, Integer workingDays) {
        List<LocalDate> dates = new ArrayList<>();
        LocalDate current = start;
        int count = 0;
        while (count < workingDays) {
            if (isHoliday(current)) {
                current = current.plusDays(1);
                continue;
            }
            dates.add(current);
            count++;
            current = current.plusDays(1);
        }
        return dates;
    }

    private Part findPartOrThrow(Long partId) {
        return partRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found: " + partId));
    }

    private Map<Long, Part> findPartsById(List<Long> partIds) {
        List<Part> parts = partRepository.findAllById(partIds);
        return parts.stream().collect(Collectors.toMap(Part::getId, p -> p, (a, b) -> a, HashMap::new));
    }

    private void validateScheduleRequest(ScheduleRequest request) {
        if (request.getStartDate() == null) {
            throw new BadRequestException("Start date is required");
        }
        if (request.getWorkingDays() == null || request.getWorkingDays() < 1) {
            throw new BadRequestException("Working days must be at least 1");
        }
        if (request.getQty() == null || request.getQty() <= 0) {
            throw new BadRequestException("Quantity must be greater than 0");
        }
    }

    private String normalizeThickness(String thickness) {
        if (thickness == null || thickness.trim().isEmpty()) {
            throw new BadRequestException("Thickness is required");
        }
        return thickness.trim();
    }

    private List<Double> splitDailyQuantities(Double totalQty, int days) {
        BigDecimal total = BigDecimal.valueOf(totalQty).setScale(3, RoundingMode.HALF_UP);
        BigDecimal dayCount = BigDecimal.valueOf(days);
        BigDecimal base = total.divide(dayCount, 3, RoundingMode.DOWN);
        List<Double> quantities = new ArrayList<>(days);
        BigDecimal assigned = BigDecimal.ZERO;

        for (int i = 0; i < days; i++) {
            quantities.add(base.doubleValue());
            assigned = assigned.add(base);
        }

        BigDecimal adjustment = total.subtract(assigned).setScale(3, RoundingMode.HALF_UP);
        BigDecimal lastQty = BigDecimal.valueOf(quantities.get(days - 1)).add(adjustment);
        quantities.set(days - 1, lastQty.setScale(3, RoundingMode.HALF_UP).doubleValue());
        return quantities;
    }

    private List<Double> splitWholeUnitQuantities(Double totalQty, int days) {
        int totalUnits = BigDecimal.valueOf(totalQty).setScale(0, RoundingMode.UNNECESSARY).intValueExact();
        int base = totalUnits / days;
        int remainder = totalUnits % days;
        List<Double> quantities = new ArrayList<>(days);

        for (int i = 0; i < days; i++) {
            quantities.add((double) (base + (i < remainder ? 1 : 0)));
        }

        return quantities;
    }

    private boolean isWholeNumber(Double value) {
        if (value == null || !Double.isFinite(value)) {
            return false;
        }
        return BigDecimal.valueOf(value).stripTrailingZeros().scale() <= 0;
    }

    private double round(double value) {
        return BigDecimal.valueOf(value).setScale(3, RoundingMode.HALF_UP).doubleValue();
    }

    private void clearPreviousSchedules() {
        scheduleRepository.deleteAllInBatch();
    }

    private void collectPlannedSubparts(Part parent, double parentQty, Map<Long, PlannedSubpart> accumulator) {
        List<Part> subparts = parent.getSubparts() != null ? parent.getSubparts() : List.of();
        for (Part child : subparts) {
            double bomQty = child.getBomQty() != null ? child.getBomQty() : 0.0;
            double requiredQty = round(parentQty * bomQty);

            if (child.getId() != null) {
                PlannedSubpart existing = accumulator.get(child.getId());
                if (existing == null) {
                    accumulator.put(child.getId(), new PlannedSubpart(child, requiredQty));
                } else {
                    accumulator.put(child.getId(),
                            new PlannedSubpart(child, round(existing.requiredQty() + requiredQty)));
                }
            }

            // Recurse so deeper-level subparts are included too.
            collectPlannedSubparts(child, requiredQty, accumulator);
        }
    }

    private void createSnapshot(List<Schedule> schedules, ScheduleType scheduleType, String generatedFor) {
        if (schedules == null || schedules.isEmpty()) {
            return;
        }

        List<Schedule> orderedSchedules = schedules.stream()
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(Schedule::getTargetDate).thenComparing(Schedule::getId))
                .toList();

        LocalDate firstDate = orderedSchedules.get(0).getTargetDate();
        YearMonth month = YearMonth.from(firstDate);
        LocalDateTime now = LocalDateTime.now();

        Set<String> partNames = orderedSchedules.stream()
                .map(Schedule::getPartName)
                .filter(name -> name != null && !name.isBlank())
                .collect(Collectors.toCollection(LinkedHashSet::new));

        List<ScheduleRowDTO> rowDtos = orderedSchedules.stream()
                .map(this::toRowDto)
                .toList();
        Map<String, Object> printPayload = buildPrintPayload(orderedSchedules);

        ScheduleSnapshot snapshot = new ScheduleSnapshot();
        snapshot.setMonthKey(month.toString());
        snapshot.setGeneratedDate(now.toLocalDate());
        snapshot.setGeneratedAt(now);
        snapshot.setScheduleType(scheduleType);
        snapshot.setTotalRows(orderedSchedules.size());
        snapshot.setPartCount(partNames.size());
        snapshot.setGeneratedFor(sanitizeGeneratedFor(generatedFor));
        snapshot.setPartNamesSummary(buildPartNamesSummary(partNames));
        snapshot.setPrintPayloadJson(writeJson(printPayload));
        snapshot.setScheduleRowsJson(writeJson(rowDtos));

        orderedSchedules.stream()
                .map(Schedule::getTargetDate)
                .filter(Objects::nonNull)
                .distinct()
                .forEach(snapshot::addTargetDate);

        scheduleSnapshotRepository.save(snapshot);
    }

    private ScheduleSnapshotSummaryDTO toSummaryDto(ScheduleSnapshot snapshot) {
        return new ScheduleSnapshotSummaryDTO(
                snapshot.getId(),
                snapshot.getMonthKey(),
                snapshot.getGeneratedDate(),
                snapshot.getGeneratedAt(),
                snapshot.getScheduleType(),
                snapshot.getTotalRows(),
                snapshot.getPartCount(),
                snapshot.getGeneratedFor(),
                snapshot.getPartNamesSummary());
    }

    private ScheduleRowDTO toRowDto(Schedule schedule) {
        return new ScheduleRowDTO(
                schedule.getId(),
                schedule.getReferenceId(),
                schedule.getType(),
                schedule.getThickness(),
                schedule.getPartName(),
                schedule.getTargetDate(),
                schedule.getDailyQty(),
                schedule.getTotalQty());
    }

    private Map<String, Object> buildPrintPayload(List<Schedule> schedules) {
        Map<LocalDate, Map<String, Double>> rowsByDate = new TreeMap<>();
        LinkedHashSet<String> partNames = new LinkedHashSet<>();

        for (Schedule schedule : schedules) {
            if (schedule.getTargetDate() == null || schedule.getPartName() == null
                    || schedule.getPartName().isBlank()) {
                continue;
            }
            rowsByDate.computeIfAbsent(schedule.getTargetDate(), d -> new HashMap<>())
                    .merge(schedule.getPartName(), schedule.getDailyQty() != null ? schedule.getDailyQty() : 0.0,
                            Double::sum);
            partNames.add(schedule.getPartName());
        }

        List<String> orderedPartNames = partNames.stream().sorted(String.CASE_INSENSITIVE_ORDER).toList();
        List<String> columns = new LinkedList<>();
        columns.add("Date");
        columns.add("Day");
        columns.add("Working Day");
        columns.addAll(orderedPartNames);

        DateTimeFormatter dateFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy");
        List<Map<String, Object>> rows = new ArrayList<>();
        int workingDay = 1;

        for (Map.Entry<LocalDate, Map<String, Double>> entry : rowsByDate.entrySet()) {
            LocalDate date = entry.getKey();
            Map<String, Double> qtyByPart = entry.getValue();

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("targetDate", date.toString());
            row.put("dateLabel", date.format(dateFormatter));
            row.put("dayLabel", date.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH));
            row.put("workingDay", workingDay++);

            Map<String, Double> orderedQty = new LinkedHashMap<>();
            for (String partName : orderedPartNames) {
                if (qtyByPart.containsKey(partName)) {
                    orderedQty.put(partName, qtyByPart.get(partName));
                }
            }
            row.put("qtyByPart", orderedQty);
            rows.add(row);
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("columns", columns);
        payload.put("rows", rows);
        return payload;
    }

    private String writeJson(Object payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException ex) {
            throw new BadRequestException("Failed to serialize schedule snapshot payload");
        }
    }

    private YearMonth parseMonth(String month) {
        if (month == null || month.isBlank()) {
            throw new BadRequestException("Month is required in yyyy-MM format");
        }
        try {
            return YearMonth.parse(month);
        } catch (Exception ex) {
            throw new BadRequestException("Month must be in yyyy-MM format");
        }
    }

    private String buildPartNamesSummary(Set<String> partNames) {
        if (partNames == null || partNames.isEmpty()) {
            return "";
        }
        String joined = partNames.stream()
                .filter(name -> name != null && !name.isBlank())
                .sorted(String.CASE_INSENSITIVE_ORDER)
                .collect(Collectors.joining(", "));
        if (joined.length() <= 1000) {
            return joined;
        }
        return joined.substring(0, 997) + "...";
    }

    private String sanitizeGeneratedFor(String generatedFor) {
        if (generatedFor == null || generatedFor.isBlank()) {
            return "";
        }
        String value = generatedFor.trim();
        if (value.length() <= 255) {
            return value;
        }
        return value.substring(0, 252) + "...";
    }

    private record PlannedSubpart(Part part, double requiredQty) {
    }
}
