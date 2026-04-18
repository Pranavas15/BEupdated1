# Per-Part Qty Scheduler Enhancement

**Goal:** Generate schedules with different qty/start/workingDays per part.

**Plan:**

1. [x] Create DTO PartScheduleRequest.java (partId, qty, startDate, workingDays)
2. [x] Create DTO BatchScheduleRequest.java (List<PartScheduleRequest>)
3. [x] Add SchedulerService.generateBatchSchedules(BatchScheduleRequest)
4. [x] Add SchedulerController POST /api/schedules/batch
5. [x] mvn clean compile
6. [ ] Test batch

Existing single/thickness use same qty for all.
Batch: arbitrary parts/qtys.

Proceed?
