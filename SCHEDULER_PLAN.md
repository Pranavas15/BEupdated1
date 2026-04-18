# Scheduler Plan (Approved)

**Input:** qty, startDate, workingDays (int).
**Logic:** From startDate, advance workingDays days, skip Thursdays. dailyQty = qty / workingDays.
**APIs:**

1. POST /api/parts/{partId}/schedule: For single part.
2. POST /api/subparts/schedule: All subparts.
3. POST /api/parts/thickness/{thickness}/schedule: Parts with matching thickness (global query).
4. POST /api/subparts/thickness/{thickness}/schedule: Subparts with thickness.

**Entities (New Package scheduler/):**

- Schedule (id, referenceId (part/subpart), type ('PART'/'SUBPART'/'THICKNESS'), thickness?, targetDate, dailyQty, totalQty)
- ScheduleRequest DTO (qty: double, startDate: LocalDate, workingDays: int)

**Flow:**

1. Controller → SchedulerService.generateSchedule(referenceId, type, thickness?, request)
2. Service:
   - Query parts/subparts by id/thickness.
   - Calc endDate = startDate + workingDays working days (skip Thu).
   - dailyQty = qty / workingDays
   - For each valid date: new Schedule(...) save.
3. Repo: ScheduleRepository with custom queries by thickness/type.

**No mixing:** New controllers/service/repo/dto/model.

**Sample Request:**
POST /api/parts/1/schedule {"qty":100, "startDate":"2024-04-01", "workingDays":10}
→ Calculates 10 working days from 04-01, skip Th, dailyQty=10, saves 10 Schedule rows.

Approve final?
