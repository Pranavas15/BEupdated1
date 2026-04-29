package com.example.planner.service;

import com.example.planner.dto.PartDTO;
import com.example.planner.exception.BadRequestException;
import com.example.planner.exception.FileStorageException;
import com.example.planner.exception.ResourceNotFoundException;
import com.example.planner.model.Part;
import com.example.planner.repository.PartRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Service
public class PartService {
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("dwg", "dxf", "pdf");
    private static final String DEFAULT_COMPANY_CODE = "BE";

    private final PartRepository partRepository;
    private final Path designStoragePath;

    public PartService(PartRepository partRepository,
            @Value("${app.design.storage-dir:design-files}") String storageDir) {
        this.partRepository = partRepository;
        this.designStoragePath = Paths.get(storageDir).toAbsolutePath().normalize();
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void migratePartIdentifiersOnStartup() {
        migratePartIdentifiersIfNeeded();
    }

    @Transactional
    public PartDTO uploadDesign(Long partId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Design file is required");
        }
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "design";
        String extension = extractExtension(originalName);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new BadRequestException("Only .DWG, .DXF or .PDF files are allowed");
        }

        Part part = partRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found: " + partId));

        try {
            Files.createDirectories(designStoragePath);

            if (part.getDesignStoredName() != null && !part.getDesignStoredName().isBlank()) {
                Path oldPath = designStoragePath.resolve(part.getDesignStoredName()).normalize();
                if (oldPath.startsWith(designStoragePath)) {
                    Files.deleteIfExists(oldPath);
                }
            }

            String storedName = buildStoredDesignName(part, extension);
            Path destination = designStoragePath.resolve(storedName).normalize();
            if (!destination.startsWith(designStoragePath)) {
                throw new FileStorageException("Invalid design storage path");
            }

            Files.copy(file.getInputStream(), destination, StandardCopyOption.REPLACE_EXISTING);

            part.setDesignStoredName(storedName);
            part.setDesignOriginalName(originalName);
            part.setDesignSize(file.getSize());
            part.setDesignUploadedAt(LocalDateTime.now());
            part.setDesignContentType(resolveContentType(extension));

            Part saved = partRepository.save(part);
            return toDTO(saved);
        } catch (IOException ex) {
            throw new FileStorageException("Failed to store design file", ex);
        }
    }

    @Transactional(readOnly = true)
    public DesignFileData getDesignFile(Long partId) {
        Part part = partRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found: " + partId));
        if (part.getDesignStoredName() == null || part.getDesignStoredName().isBlank()) {
            throw new ResourceNotFoundException("Design file not found for part: " + partId);
        }

        Path filePath = designStoragePath.resolve(part.getDesignStoredName()).normalize();
        if (!filePath.startsWith(designStoragePath) || !Files.exists(filePath)) {
            throw new ResourceNotFoundException("Design file not found for part: " + partId);
        }

        Resource resource = new FileSystemResource(filePath.toFile());
        return new DesignFileData(
                resource,
                part.getDesignOriginalName() != null ? part.getDesignOriginalName() : filePath.getFileName().toString(),
                part.getDesignContentType() != null ? part.getDesignContentType()
                        : MediaType.APPLICATION_OCTET_STREAM_VALUE);
    }

    @Transactional
    public List<PartDTO> getRootPartsTree() {
        migratePartIdentifiersIfNeeded();
        return partRepository.findByParentIsNull().stream().map(this::toDTO).toList();
    }

    @Transactional
    public Page<PartDTO> getPartsPage(Pageable pageable) {
        migratePartIdentifiersIfNeeded();
        return partRepository.findAllBy(pageable).map(this::toFlatDTO);
    }

    @Transactional
    public Page<PartDTO> getRootPartsPage(Pageable pageable) {
        migratePartIdentifiersIfNeeded();
        return partRepository.findByParentIsNull(pageable).map(this::toFlatDTO);
    }

    @Transactional
    public PartDTO createPart(PartDTO dto, Long parentId) {
        migratePartIdentifiersIfNeeded();
        Part part = toEntity(dto, null);

        if (parentId != null) {
            Part parent = partRepository.findById(parentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent part not found: " + parentId));
            part.setParent(parent);
            part.setCompanyCode(parent.getCompanyCode());
        } else {
            part.setCompanyCode(normalizeCompanyCode(dto.getCompanyCode()));
        }

        // Cascade save the entire tree
        Part saved = partRepository.save(part);

        recalculatePartNumbers();

        return toDTO(saved);
    }

    @Transactional
    public PartDTO updatePart(Long partId, PartDTO dto) {
        migratePartIdentifiersIfNeeded();
        Part existing = partRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found: " + partId));

        existing.setName(dto.getName() != null ? dto.getName().trim() : existing.getName());
        existing.setThickness(dto.getThickness() != null ? dto.getThickness().trim() : null);
        existing.setBomQty(dto.getBomQty());

        Long newParentId = dto.getParentId();
        if (newParentId == null) {
            existing.setParent(null);
        } else {
            if (newParentId.equals(partId)) {
                throw new BadRequestException("Part cannot be parent of itself");
            }
            Part parent = partRepository.findById(newParentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent part not found: " + newParentId));
            if (isDescendant(existing, parent)) {
                throw new BadRequestException("Invalid parent selection: cyclic hierarchy is not allowed");
            }
            existing.setParent(parent);
            existing.setCompanyCode(parent.getCompanyCode());
        }

        if (existing.getParent() == null) {
            existing.setCompanyCode(normalizeCompanyCode(dto.getCompanyCode()));
        }

        Part saved = partRepository.save(existing);
        recalculatePartNumbers();
        return toDTO(saved);
    }

    @Transactional
    public PartDTO getPartById(Long id) {
        migratePartIdentifiersIfNeeded();
        Part part = partRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found: " + id));
        return toDTO(part);
    }

    @Transactional
    public void deletePart(Long id) {
        if (!partRepository.existsById(id)) {
            throw new ResourceNotFoundException("Part not found: " + id);
        }
        partRepository.deleteById(id);
    }

    @Transactional
    public void deleteDesign(Long partId) {
        Part part = partRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Part not found: " + partId));

        if (part.getDesignStoredName() != null && !part.getDesignStoredName().isBlank()) {
            Path filePath = designStoragePath.resolve(part.getDesignStoredName()).normalize();
            if (filePath.startsWith(designStoragePath)) {
                try {
                    Files.deleteIfExists(filePath);
                } catch (IOException ex) {
                    throw new FileStorageException("Failed to delete design file", ex);
                }
            }
        }

        part.setDesignStoredName(null);
        part.setDesignOriginalName(null);
        part.setDesignContentType(null);
        part.setDesignSize(null);
        part.setDesignUploadedAt(null);
        partRepository.save(part);
    }

    @Transactional
    public Page<PartDTO> searchByThickness(String thickness, Pageable pageable) {
        migratePartIdentifiersIfNeeded();
        return partRepository.findByThicknessIgnoreCase(thickness.trim(), pageable).map(this::toFlatDTO);
    }

    @Transactional
    public Page<PartDTO> searchByName(String name, Pageable pageable) {
        migratePartIdentifiersIfNeeded();
        return partRepository.findByNameContainingIgnoreCase(name.trim(), pageable).map(this::toFlatDTO);
    }

    private PartDTO toDTO(Part part) {
        PartDTO dto = toFlatDTO(part);

        List<PartDTO> subparts = new ArrayList<>();
        if (part.getSubparts() != null) {
            for (Part child : part.getSubparts()) {
                subparts.add(toDTO(child));
            }
        }
        dto.setSubparts(subparts);
        return dto;
    }

    private PartDTO toFlatDTO(Part part) {
        PartDTO dto = new PartDTO();
        dto.setId(part.getId());
        dto.setName(part.getName());
        dto.setPartNumber(part.getPartNumber());
        dto.setCompanyCode(part.getCompanyCode());
        dto.setThickness(part.getThickness());
        dto.setBomQty(part.getBomQty());
        dto.setParentId(part.getParent() != null ? part.getParent().getId() : null);
        dto.setHasDesign(part.getDesignStoredName() != null && !part.getDesignStoredName().isBlank());
        dto.setDesignOriginalName(part.getDesignOriginalName());
        dto.setDesignContentType(part.getDesignContentType());
        dto.setDesignSize(part.getDesignSize());
        dto.setDesignUploadedAt(part.getDesignUploadedAt());
        return dto;
    }

    private Part toEntity(PartDTO dto, Part parent) {
        Part part = new Part();
        part.setName(dto.getName());
        part.setPartNumber(dto.getPartNumber());
        part.setCompanyCode(dto.getCompanyCode());
        part.setThickness(dto.getThickness());
        part.setBomQty(dto.getBomQty());
        part.setParent(parent);

        if (dto.getSubparts() != null) {
            for (PartDTO childDTO : dto.getSubparts()) {
                Part child = toEntity(childDTO, part);
                part.addSubpart(child);
            }
        }

        return part;
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0 || idx == filename.length() - 1) {
            return "";
        }
        return filename.substring(idx + 1).toLowerCase();
    }

    private String resolveContentType(String extension) {
        if ("dxf".equals(extension)) {
            return "image/vnd.dxf";
        }
        if ("pdf".equals(extension)) {
            return MediaType.APPLICATION_PDF_VALUE;
        }
        return "application/acad";
    }

    private String buildStoredDesignName(Part part, String extension) {
        String safePartName = sanitizeFileSegment(part.getName());
        return safePartName + "-" + part.getId() + "." + extension;
    }

    private String sanitizeFileSegment(String value) {
        if (value == null || value.isBlank()) {
            return "part";
        }

        String normalized = Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
        String sanitized = normalized
                .replaceAll("[^a-zA-Z0-9]+", "-")
                .replaceAll("^-+|-+$", "")
                .toLowerCase();

        return sanitized.isBlank() ? "part" : sanitized;
    }

    public record DesignFileData(Resource resource, String fileName, String contentType) {
    }

    private boolean isDescendant(Part source, Part potentialParent) {
        if (source.getSubparts() == null || source.getSubparts().isEmpty()) {
            return false;
        }
        for (Part child : source.getSubparts()) {
            if (child.getId() != null && child.getId().equals(potentialParent.getId())) {
                return true;
            }
            if (isDescendant(child, potentialParent)) {
                return true;
            }
        }
        return false;
    }

    private void recalculatePartNumbers() {
        List<Part> roots = partRepository.findByParentIsNull().stream()
                .sorted(Comparator.comparing(Part::getId, Comparator.nullsLast(Long::compareTo)))
                .toList();
        Map<String, Integer> nextRootNumberByCompany = new HashMap<>();

        for (Part root : roots) {
            String companyCode = normalizeCompanyCode(root.getCompanyCode());
            root.setCompanyCode(companyCode);
            int rootNumber = nextRootNumberByCompany.merge(companyCode, 1, Integer::sum);
            root.setPartNumber(companyCode + "-" + rootNumber);
            updateChildPartNumbers(root);
        }
    }

    private void updateChildPartNumbers(Part parent) {
        List<Part> children = parent.getSubparts().stream()
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(Part::getId, Comparator.nullsLast(Long::compareTo)))
                .toList();

        for (int index = 0; index < children.size(); index++) {
            Part child = children.get(index);
            child.setCompanyCode(parent.getCompanyCode());
            child.setPartNumber(parent.getPartNumber() + "." + (index + 1));
            updateChildPartNumbers(child);
        }
    }

    private void migratePartIdentifiersIfNeeded() {
        List<Part> allParts = partRepository.findAllByOrderByIdAsc();
        boolean needsMigration = allParts.stream()
                .anyMatch(part -> part.getCompanyCode() == null || part.getCompanyCode().isBlank());

        if (!needsMigration) {
            return;
        }

        recalculatePartNumbers();
        partRepository.flush();
    }

    private String normalizeCompanyCode(String companyCode) {
        String value = companyCode != null ? companyCode.trim().toUpperCase(Locale.ROOT) : "";
        if (value.isEmpty()) {
            return DEFAULT_COMPANY_CODE;
        }
        value = value.replaceAll("[^A-Z0-9_-]", "");
        if (value.isEmpty()) {
            return DEFAULT_COMPANY_CODE;
        }
        return value.length() <= 40 ? value : value.substring(0, 40);
    }
}
