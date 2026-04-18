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

export default function BomSection({
  activeTab,
  loading,
  formMessage,
  snapshotMonth,
  setSnapshotMonth,
  snapshotGeneratedDate,
  setSnapshotGeneratedDate,
  snapshotResults,
  selectedSnapshotId,
  setSelectedSnapshotId,
  searchSnapshotsByMonth,
  searchSnapshotsByGeneratedDate,
  loadSelectedSnapshot,
  availableParts,
  selectedPartId,
  setSelectedPartId,
  generateBom,
  hasGeneratedBom,
  selectedScheduleTitle,
  parentGroups,
  overallItems,
  hasData,
  formatQty,
  printBomReport,
  printTitle,
}) {
  const [snapshotSearchMode, setSnapshotSearchMode] = useState("month");

  if (activeTab !== "bom") {
    return null;
  }

  const monthOptions = buildMonthOptions(snapshotMonth);

  function runQuickSnapshotSearch() {
    if (snapshotSearchMode === "month") {
      searchSnapshotsByMonth();
      return;
    }
    searchSnapshotsByGeneratedDate();
  }

  return (
    <>
      <section className="card">
        <h2>BOM Schedule Selector</h2>
        <div className="snapshotQuickSearch">
          <label>
            Search By
            <select
              value={snapshotSearchMode}
              onChange={(e) => setSnapshotSearchMode(e.target.value)}
            >
              <option value="month">Month</option>
              <option value="generatedDate">Generated Date</option>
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
                value={snapshotGeneratedDate}
                onChange={(e) => setSnapshotGeneratedDate(e.target.value)}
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
          Main Parts Schedule
          <select
            value={selectedSnapshotId}
            onChange={(e) => setSelectedSnapshotId(e.target.value)}
          >
            <option value="">Select schedule</option>
            {snapshotResults.map((item) => (
              <option key={item.id} value={item.id}>
                ID {item.id} | Month {item.monthKey} | Generated{" "}
                {item.generatedDate} | Rows {item.totalRows} | For{" "}
                {item.generatedFor || item.partNamesSummary || "-"}
              </option>
            ))}
          </select>
        </label>

        <div className="actions">
          <button
            className="secondary"
            onClick={loadSelectedSnapshot}
            disabled={loading || !selectedSnapshotId}
          >
            {loading ? "Loading..." : "Load Selected Schedule"}
          </button>
        </div>

        <label>
          Part
          <select
            value={selectedPartId}
            onChange={(e) => setSelectedPartId(e.target.value)}
            disabled={availableParts.length === 0}
          >
            <option value="">Select part</option>
            {availableParts.map((part) => (
              <option key={part.id} value={part.id}>
                {part.name} | ID {part.id} | Qty {formatQty(part.totalQty)}
              </option>
            ))}
          </select>
        </label>

        <button onClick={generateBom} disabled={loading || !selectedPartId}>
          {loading ? "Generating..." : "Generate BOM"}
        </button>

        {formMessage.text && (
          <section className={`notice ${formMessage.type}`}>
            {formMessage.text}
          </section>
        )}
      </section>

      {selectedScheduleTitle && hasGeneratedBom && (
        <section className="card print-sheet">
          <div className="printSheetHeader">
            <div>
              <h2>BOM Report</h2>
              <p>Selected-part BOM and total subpart quantities.</p>
            </div>
            <button
              className="secondary printHide"
              onClick={printBomReport}
              disabled={!hasData}
            >
              Print BOM
            </button>
          </div>
          <h2 className="printOnlyTitle">{printTitle || "BOM Report"}</h2>
          <p className="reportMeta">{selectedScheduleTitle}</p>

          {!hasData ? (
            <div className="card reportSection">
              <div className="reportSectionHeader">
                <h2>No Subparts Available</h2>
              </div>
              <p>
                No subparts are available for the selected part in this BOM
                report.
              </p>
            </div>
          ) : (
            <>
              <div className="card reportSection">
                <div className="reportSectionHeader">
                  <h2>Overall BOM Qty</h2>
                </div>
                <div className="tableWrap printTableWrap">
                  <table className="printMatrixTable reportTable">
                    <thead>
                      <tr>
                        <th>Subpart</th>
                        <th>Part Number</th>
                        <th>Thickness</th>
                        <th>Level</th>
                        <th>BomQty</th>
                        <th>Overall Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overallItems.map((item) => (
                        <tr key={item.id}>
                          <td>{item.name}</td>
                          <td>{item.partNumber}</td>
                          <td>{item.thickness}</td>
                          <td>{item.level}</td>
                          <td>{formatQty(item.factor)}</td>
                          <td>{formatQty(item.totalQty)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {parentGroups.map((group) => (
                <div className="card reportSection" key={group.parentId}>
                  <div className="reportSectionHeader">
                    <h2>{group.parentName}</h2>
                  </div>
                  <div className="tableWrap printTableWrap">
                    <table className="printMatrixTable reportTable">
                      <thead>
                        <tr>
                          <th>Subpart</th>
                          <th>Part Number</th>
                          <th>Thickness</th>
                          <th>Level</th>
                          <th>BomQty</th>
                          <th>Required Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((item) => (
                          <tr key={`${group.parentId}-${item.id}`}>
                            <td>{item.name}</td>
                            <td>{item.partNumber}</td>
                            <td>{item.thickness}</td>
                            <td>{item.level}</td>
                            <td>{formatQty(item.factor)}</td>
                            <td>{formatQty(item.totalQty)}</td>
                          </tr>
                        ))}
                        {group.items.length === 0 && (
                          <tr>
                            <td colSpan="6">No BOM rows for this parent.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      )}
    </>
  );
}
