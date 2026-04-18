package com.example.planner.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "parts", indexes = {
        @Index(name = "idx_parts_parent_id", columnList = "parent_id"),
        @Index(name = "idx_parts_thickness", columnList = "thickness"),
        @Index(name = "idx_parts_name", columnList = "name")
})
public class Part {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    // This will hold the hierarchical numbering like "5", "5.1", "5.2"
    @Column(length = 120)
    private String partNumber;

    @Column(name = "company_code", length = 40)
    private String companyCode;

    @Column(length = 50)
    private String thickness;

    @Column(name = "bom_qty")
    private Double bomQty;

    @Column(name = "design_stored_name", length = 255)
    private String designStoredName;

    @Column(name = "design_original_name", length = 255)
    private String designOriginalName;

    @Column(name = "design_content_type", length = 120)
    private String designContentType;

    @Column(name = "design_size")
    private Long designSize;

    @Column(name = "design_uploaded_at")
    private LocalDateTime designUploadedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    @JsonIgnore // Prevents Jackson from infinitely looping when generating JSON
    private Part parent;

    @OneToMany(mappedBy = "parent", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Part> subparts = new ArrayList<>();

    public Part() {
    }

    public Part(String name, Part parent) {
        this.name = name;
        this.parent = parent;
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

    public Part getParent() {
        return parent;
    }

    public void setParent(Part parent) {
        this.parent = parent;
    }

    public List<Part> getSubparts() {
        return subparts;
    }

    // Links the parent to the children automatically when Jackson parses a single,
    // nested JSON request
    public void setSubparts(List<Part> subparts) {
        this.subparts = subparts;
        if (subparts != null) {
            for (Part subpart : subparts) {
                subpart.setParent(this);
            }
        }
    }

    public void addSubpart(Part subpart) {
        subparts.add(subpart);
        subpart.setParent(this);
    }

    public void removeSubpart(Part subpart) {
        subparts.remove(subpart);
        subpart.setParent(null);
    }

    public String getDesignStoredName() {
        return designStoredName;
    }

    public void setDesignStoredName(String designStoredName) {
        this.designStoredName = designStoredName;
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
