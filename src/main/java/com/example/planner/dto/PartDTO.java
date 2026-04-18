package com.example.planner.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.time.LocalDateTime;
import java.util.List;

public class PartDTO {
    private Long id;

    @NotBlank(message = "Name is required")
    @Size(max = 120, message = "Name must be at most 120 characters")
    private String name;

    @Size(max = 120, message = "Part number must be at most 120 characters")
    private String partNumber;

    @Size(max = 40, message = "Company code must be at most 40 characters")
    private String companyCode;

    @Size(max = 50, message = "Thickness must be at most 50 characters")
    private String thickness;
    @Positive(message = "BOM quantity must be greater than 0")
    private Double bomQty;
    private Long parentId;
    private boolean hasDesign;
    private String designOriginalName;
    private String designContentType;
    private Long designSize;
    private LocalDateTime designUploadedAt;

    @Valid
    private List<PartDTO> subparts = new ArrayList<>();

    public PartDTO() {
    }

    public PartDTO(Long id, String name, String partNumber, String thickness, Double bomQty, Long parentId, List<PartDTO> subparts) {
        this.id = id;
        this.name = name;
        this.partNumber = partNumber;
        this.thickness = thickness;
        this.bomQty = bomQty;
        this.parentId = parentId;
        this.subparts = subparts != null ? subparts : new ArrayList<>();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getPartNumber() {
        return partNumber;
    }

    public void setPartNumber(String partNumber) {
        this.partNumber = partNumber;
    }

    public String getCompanyCode() {
        return companyCode;
    }

    public void setCompanyCode(String companyCode) {
        this.companyCode = companyCode;
    }

    public String getThickness() {
        return thickness;
    }

    public void setThickness(String thickness) {
        this.thickness = thickness;
    }

    public Double getBomQty() {
        return bomQty;
    }

    public void setBomQty(Double bomQty) {
        this.bomQty = bomQty;
    }

    public Long getParentId() {
        return parentId;
    }

    public void setParentId(Long parentId) {
        this.parentId = parentId;
    }

    public List<PartDTO> getSubparts() {
        return subparts;
    }

    public void setSubparts(List<PartDTO> subparts) {
        this.subparts = subparts != null ? subparts : new ArrayList<>();
    }

    public boolean isHasDesign() {
        return hasDesign;
    }

    public void setHasDesign(boolean hasDesign) {
        this.hasDesign = hasDesign;
    }

    public String getDesignOriginalName() {
        return designOriginalName;
    }

    public void setDesignOriginalName(String designOriginalName) {
        this.designOriginalName = designOriginalName;
    }

    public String getDesignContentType() {
        return designContentType;
    }

    public void setDesignContentType(String designContentType) {
        this.designContentType = designContentType;
    }

    public Long getDesignSize() {
        return designSize;
    }

    public void setDesignSize(Long designSize) {
        this.designSize = designSize;
    }

    public LocalDateTime getDesignUploadedAt() {
        return designUploadedAt;
    }

    public void setDesignUploadedAt(LocalDateTime designUploadedAt) {
        this.designUploadedAt = designUploadedAt;
    }
}
