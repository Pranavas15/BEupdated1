package com.example.planner.controller;

import com.example.planner.dto.PartDTO;
import com.example.planner.service.PartService;
import com.example.planner.service.PartService.DesignFileData;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.multipart.MultipartFile;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/parts")
@Validated
public class PartController {

    private final PartService partService;

    public PartController(PartService partService) {
        this.partService = partService;
    }

    @GetMapping
    public ResponseEntity<Page<PartDTO>> getParts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(partService.getPartsPage(PageRequest.of(page, size)));
    }

    @GetMapping("/roots")
    public ResponseEntity<Page<PartDTO>> getRootParts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(partService.getRootPartsPage(PageRequest.of(page, size)));
    }

    @GetMapping("/tree")
    public ResponseEntity<List<PartDTO>> getRootPartsTree() {
        return ResponseEntity.ok(partService.getRootPartsTree());
    }

    @PostMapping
    public ResponseEntity<PartDTO> createPart(@RequestBody @Valid PartDTO partDto,
            @RequestParam(required = false) @Positive Long parentId, UriComponentsBuilder uriBuilder) {
        PartDTO created = partService.createPart(partDto, parentId);
        URI location = uriBuilder.path("/api/parts/{id}").buildAndExpand(created.getId()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/{id}")
    public ResponseEntity<PartDTO> getPart(@PathVariable @Positive Long id) {
        return ResponseEntity.ok(partService.getPartById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PartDTO> updatePart(@PathVariable @Positive Long id, @RequestBody @Valid PartDTO partDto) {
        return ResponseEntity.ok(partService.updatePart(id, partDto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePart(@PathVariable @Positive Long id) {
        partService.deletePart(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/search")
    public ResponseEntity<Page<PartDTO>> searchByThickness(
            @RequestParam @NotBlank String thickness,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(partService.searchByThickness(thickness, PageRequest.of(page, size)));
    }

    @GetMapping("/search/name")
    public ResponseEntity<Page<PartDTO>> searchByName(
            @RequestParam @NotBlank String name,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(partService.searchByName(name, PageRequest.of(page, size)));
    }

    @PostMapping(value = "/{id}/design", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PartDTO> uploadDesign(@PathVariable @Positive Long id,
            @RequestParam("file") MultipartFile file) {
        PartDTO updated = partService.uploadDesign(id, file);
        return ResponseEntity.ok(updated);
    }

    @GetMapping("/{id}/design")
    public ResponseEntity<Resource> viewDesign(@PathVariable @Positive Long id,
            @RequestParam(defaultValue = "false") boolean download) {
        DesignFileData data = partService.getDesignFile(id);
        String dispositionType = download ? "attachment" : "inline";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, dispositionType + "; filename=\"" + data.fileName() + "\"")
                .contentType(MediaType.parseMediaType(data.contentType()))
                .body(data.resource());
    }

    @DeleteMapping("/{id}/design")
    public ResponseEntity<Void> deleteDesign(@PathVariable @Positive Long id) {
        partService.deleteDesign(id);
        return ResponseEntity.noContent().build();
    }
}
