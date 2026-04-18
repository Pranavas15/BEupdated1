import { useState } from "react";

function buildMonthOptions(selectedMonth) {
  const today = new Date();
  const months = [];

  for (let index = -12; index <= 12; index += 1) {
    const monthDate = new Date(
      today.getFullYear(),
      today.getMonth() + index,
      1,
    );
    const year = monthDate.getFullYear();
    const month = String(monthDate.getMonth() + 1).padStart(2, "0");
    months.push(`${year}-${month}`);
  }

  if (selectedMonth && !months.includes(selectedMonth)) {
    months.push(selectedMonth);
  }

  return [...new Set(months)].sort((left, right) => right.localeCompare(left));
}

export default function PartsScheduleSection({
  activeTab,
  loading,
  formMessage,
  pageMode,
  setPageMode,
  statusText,
  parentParts,
  partsById,
  selectedPartIds,
  setSelectedPartIds,
  qtyByPartId,
  setQtyByPartId,
  startDate,
  setStartDate,
  workingDays,
  setWorkingDays,
  generatePartsSchedule,
  printableSchedule,
  formatSchedulePrintQty,
  printPartsSchedule,
  printTitle,
  snapshotMonth,
  setSnapshotMonth,
  snapshotGeneratedDate,
  setSnapshotGeneratedDate,
  snapshotTargetDate,
  setSnapshotTargetDate,
  snapshotResults,
  selectedSnapshotId,
  setSelectedSnapshotId,
  searchSnapshotsByMonth,
  searchSnapshotsByGeneratedDate,
  searchSnapshotsByTargetDate,
  loadSelectedSnapshot,
}) {
  const [snapshotSearchMode, setSnapshotSearchMode] = useState("month");

  if (activeTab !== "parts-schedule") {
    return null;
  }

  const monthOptions = buildMonthOptions(snapshotMonth);

  function runQuickSnapshotSearch() {
    if (snapshotSearchMode === "month") {
      searchSnapshotsByMonth();
      return;
    }
    if (snapshotSearchMode === "generatedDate") {
      searchSnapshotsByGeneratedDate();
      return;
    }
    searchSnapshotsByTargetDate();
  }

  return (
    <>
      {formMessage.text && (
        <section className={`notice ${formMessage.type}`}>
          {formMessage.text}
        </section>
      )}

      {pageMode === "results" ? (
        <>
          <section className="card">
            <div className="actions">
              <button
                className="secondary"
                onClick={() => setPageMode("manage")}
              >
                Back To Parts Schedule
              </button>
              {/* <button
                className="secondary"
                onClick={printPartsSchedule}
                disabled={loading || printableSchedule.rows.length === 0}
              >
                Print
              </button> */}
            </div>
          </section>

          <section className="card print-sheet">
            <div className="printSheetHeader">
              <div>
                <h2>Parts Schedule</h2>
              </div>
              <button
                className="secondary printHide"
                onClick={printPartsSchedule}
                disabled={loading || printableSchedule.rows.length === 0}
              >
                Print
              </button>
            </div>
            <h2 className="printOnlyTitle">
              {printTitle || "Main Parts Schedule"}
            </h2>
            <div className="tableWrap printTableWrap">
              <table className="printMatrixTable reportTable">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Day</th>
                    <th>Working Day</th>
                    {printableSchedule.partNames.map((partName) => (
                      <th key={partName}>{partName}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {printableSchedule.rows.map((row) => (
                    <tr key={row.dateKey}>
                      <td>{row.dateLabel}</td>
                      <td>{row.dayLabel}</td>
                      <td>{row.workingDay}</td>
                      {printableSchedule.partNames.map((partName) => (
                        <td key={`${row.dateKey}-${partName}`}>
                          {formatSchedulePrintQty(row.qtyByPart.get(partName))}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {printableSchedule.rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={Math.max(
                          3 + printableSchedule.partNames.length,
                          4,
                        )}
                      >
                        No main-parts schedule data yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="card">
            <h2>Generate Parts Schedule</h2>
            <div className="grid">
              <label>
                Start Date
                <input
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  type="date"
                />
              </label>
              <label>
                Working Days
                <input
                  value={workingDays}
                  onChange={(e) => setWorkingDays(e.target.value)}
                  type="number"
                  min="1"
                  step="1"
                />
              </label>
            </div>

            <label>
              Select Main Parts
              <select
                multiple
                className="multiSelect"
                value={selectedPartIds.map(String)}
                onChange={(e) => {
                  const nextIds = Array.from(e.target.selectedOptions).map(
                    (opt) => Number(opt.value),
                  );
                  setSelectedPartIds(nextIds);
                  setQtyByPartId((prev) => {
                    const next = {};
                    for (const id of nextIds) {
                      next[id] = prev[id] ?? "1";
                    }
                    return next;
                  });
                }}
              >
                {parentParts.map((part) => (
                  <option key={part.id} value={part.id}>
                    {part.partNumber || `Part ${part.id}`} - {part.name}
                  </option>
                ))}
              </select>
            </label>

            {selectedPartIds.length > 0 && (
              <div className="qtyList">
                {selectedPartIds.map((id) => {
                  const part =
                    partsById.get(id) ||
                    parentParts.find((item) => item.id === id);
                  return (
                    <label key={id}>
                      Qty for{" "}
                      {part
                        ? `${part.partNumber || `Part ${id}`} - ${part.name}`
                        : `Part ${id}`}
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={qtyByPartId[id] ?? ""}
                        onChange={(e) =>
                          setQtyByPartId((prev) => ({
                            ...prev,
                            [id]: e.target.value,
                          }))
                        }
                      />
                    </label>
                  );
                })}
              </div>
            )}

            <button onClick={generatePartsSchedule} disabled={loading}>
              {loading ? "Processing..." : "Generate Schedule"}
            </button>
          </section>

          <section className="card">
            <h2>Schedule History</h2>
            <div className="snapshotQuickSearch">
              <label>
                Search By
                <select
                  value={snapshotSearchMode}
                  onChange={(e) => setSnapshotSearchMode(e.target.value)}
                >
                  <option value="month">Month</option>
                  <option value="generatedDate">Generated Date</option>
                  <option value="targetDate">Target Date</option>
                </select>
              </label>
              <label>
                Search Value
                {snapshotSearchMode === "month" ? (
                  <select
                    value={snapshotMonth}
                    onChange={(e) => setSnapshotMonth(e.target.value)}
                  >
                    <option value="">Select month</option>
                    {monthOptions.map((month) => (
                      <option key={month} value={month}>
                        {month}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="date"
                    value={
                      snapshotSearchMode === "generatedDate"
                        ? snapshotGeneratedDate
                        : snapshotTargetDate
                    }
                    onChange={(e) => {
                      if (snapshotSearchMode === "generatedDate") {
                        setSnapshotGeneratedDate(e.target.value);
                      } else {
                        setSnapshotTargetDate(e.target.value);
                      }
                    }}
                  />
                )}
              </label>
              <div className="snapshotQuickSearchAction">
                <button onClick={runQuickSnapshotSearch} disabled={loading}>
                  {loading ? "Searching..." : "Search"}
                </button>
              </div>
            </div>

            <label>
              Snapshot
              <select
                value={selectedSnapshotId}
                onChange={(e) => setSelectedSnapshotId(e.target.value)}
              >
                <option value="">Select snapshot</option>
                {snapshotResults.map((item) => (
                  <option key={item.id} value={item.id}>
                    ID {item.id} | Month {item.monthKey} | Generated{" "}
                    {item.generatedDate} | Rows {item.totalRows} | For{" "}
                    {item.generatedFor || item.partNamesSummary || "-"}
                  </option>
                ))}
              </select>
            </label>

            <button
              className="secondary"
              onClick={loadSelectedSnapshot}
              disabled={loading || !selectedSnapshotId}
            >
              {loading ? "Loading..." : "Load Selected Snapshot"}
            </button>
          </section>
        </>
      )}
    </>
  );
}
