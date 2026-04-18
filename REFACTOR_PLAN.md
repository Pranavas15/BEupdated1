# Separate Tables Refactor Plan

**Information Gathered:**

- Current: Single `part` table, full hierarchy (Part parent/subparts self-ref).
- Files: model/Part.java, dto/PartDTO.java, service/PartService.java, repo/PartRepository.java, controller.
- MySQL running, data possibly present.

**Plan:**

1. **Models:**
   - Part.java: Top-level only (id, name, partNumber, thickness). @OneToMany Subpart.
   - NEW Subpart.java: id, name, partNumber, thickness, @ManyToOne Part part (part_id FK).

2. **DTOs:**
   - NEW SubpartDTO.java: Mirror Subpart.
   - PartDTO.java: subparts List<SubpartDTO> (no parentId, no recursive).

3. **Repositories:**
   - PartRepository: JpaRepository<Part, Long>
   - NEW SubpartRepository: JpaRepository<Subpart, Long>, findByPartId(Long).

4. **Service:**
   - getRootParts → findAllParts + load subparts.
   - createPart: Save part → assign PN=id → for subparts set part=part, PN=partPN+'.'+index → save.
   - Update toEntity/toDTO 1-level.
   - getPartById: Part + subparts.
   - Search thickness both tables.

5. **Controller/DTO:** Minor, return PartDTO with SubpartDTOs.

**DB:** ddl-auto=update adds subparts table (drop part? Manual or new).

**Sample Data:**
POST:
{
"name":"Assembly",
"thickness":"10mm",
"subparts": [
{"name":"Bolt", "thickness":"2mm"},
{"name":"Nut", "thickness":"2mm"}
]
}
→ parts(id=1, "Assembly", "1", "10mm")
→ subparts(id=1, "Bolt", "1.1", "2mm", part_id=1), (id=2, "Nut", "1.2", "2mm", part_id=1)

GET /api/parts → [{"id":1,"name":"Assembly","partNumber":"1","thickness":"10mm","subparts":[{"id":1,"name":"Bolt","partNumber":"1.1",...}]}]

Approve? Full nesting needed? Data migration?
