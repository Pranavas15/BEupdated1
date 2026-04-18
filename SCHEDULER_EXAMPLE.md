# Updated Scheduler Example (Table Format)

**Request:** qty=7, startDate="2024-04-01", workingDays=10 (part "Assembly")

**Logic:** qty < workingDays → 1 part/day until qty exhausted, then 0.

**Generated Table (X: Dates, Y: Parts):**

| Date       | Assembly |
| ---------- | -------- |
| 2024-04-01 | 1        |
| 2024-04-02 | 1        |
| 2024-04-03 | 1        |
| 2024-04-05 | 1        |
| 2024-04-08 | 1        |
| 2024-04-09 | 1        |
| 2024-04-10 | 1        |
| 2024-04-11 | 0        |
| 2024-04-12 | 0        |
| 2024-04-15 | 0        |

**Multi-Part (qty=15 for 2 parts):**
| Date | Assembly | Bolt |
|------------|----------|------|
| 2024-04-01 | 1 | 1 |
| ... | ... | ... |

**Store:** Schedule rows per part/date/qty.

Correct? Ready?
