// import { useEffect, useMemo, useState } from "react";
// import { formatSchedulePrintDate, formatSchedulePrintQty } from "../utils";

// function buildGraphPoints(days, partId) {
//   return (days || []).map((day) => {
//     const cell = (day.cells || []).find(
//       (item) => String(item.partId) === String(partId),
//     );
//     return {
//       dateLabel: formatSchedulePrintDate(day.targetDate),
//       shortDateLabel: formatSchedulePrintDate(day.targetDate).slice(0, 5),
//       plannedQty: Number(cell?.plannedQty || 0),
//       completedQty: Number(cell?.completedQty || 0),
//     };
//   });
// }

// export default function MonitoringSection({
//   activeTab,
//   loading,
//   message,
//   monitoringData,
//   snapshotMonth,
//   setSnapshotMonth,
//   monthOptions,
//   snapshotResults,
//   selectedSnapshotId,
//   setSelectedSnapshotId,
//   searchSnapshotsByMonth,
//   loadSelectedSnapshot,
//   selectedPartId,
//   setSelectedPartId,
//   updateCompletedQty,
//   refreshMonitoring,
// }) {
//   const parts = monitoringData?.parts || [];
//   const days = monitoringData?.days || [];
//   const [drafts, setDrafts] = useState({});

//   useEffect(() => {
//     const nextDrafts = {};
//     for (const day of days) {
//       for (const cell of day.cells || []) {
//         nextDrafts[`${day.targetDate}-${cell.partId}`] = String(
//           cell.completedQty ?? "",
//         );
//       }
//     }
//     setDrafts(nextDrafts);
//   }, [days]);

//   const effectiveSelectedPartId =
//     selectedPartId || (parts[0] ? String(parts[0].partId) : "");

//   const graphPoints = useMemo(
//     () => buildGraphPoints(days, effectiveSelectedPartId),
//     [days, effectiveSelectedPartId],
//   );

//   const selectedPart = parts.find(
//     (part) => String(part.partId) === String(effectiveSelectedPartId),
//   );
//   const maxGraphValue = Math.max(
//     ...graphPoints.flatMap((point) => [point.plannedQty, point.completedQty]),
//     1,
//   );
//   const yAxisTicks = Array.from({ length: 5 }, (_, index) => {
//     const value = (maxGraphValue * (4 - index)) / 4;
//     const y = 40 + index * 27.5;
//     return {
//       value,
//       y,
//     };
//   });

//   if (activeTab !== "monitoring") {
//     return null;
//   }

//   return (
//     <>
//       {message?.text && (
//         <section className={`notice ${message.type}`}>{message.text}</section>
//       )}

//       <section className="card">
//         <div className="actions">
//           <div>
//             <h2>Monitoring</h2>
//             <p>
//               Track planned vs completed quantities from any saved main-parts
//               schedule.
//             </p>
//           </div>
//           <button onClick={refreshMonitoring} disabled={loading}>
//             {loading ? "Refreshing..." : "Refresh Monitoring"}
//           </button>
//         </div>

//         <div className="grid">
//           <label>
//             Month
//             <select
//               value={snapshotMonth}
//               onChange={(e) => setSnapshotMonth(e.target.value)}
//             >
//               <option value="">Select month</option>
//               {monthOptions.map((month) => (
//                 <option key={month} value={month}>
//                   {month}
//                 </option>
//               ))}
//             </select>
//           </label>
//           <label>
//             Schedule
//             <select
//               value={selectedSnapshotId}
//               onChange={(e) => setSelectedSnapshotId(e.target.value)}
//               disabled={snapshotResults.length === 0}
//             >
//               <option value="">Select schedule</option>
//               {snapshotResults.map((item) => (
//                 <option key={item.id} value={item.id}>
//                   ID {item.id} | Generated {item.generatedDate} | Rows{" "}
//                   {item.totalRows} | For {item.generatedFor || "-"}
//                 </option>
//               ))}
//             </select>
//           </label>
//         </div>
//         <div className="actions">
//           <button onClick={searchSnapshotsByMonth} disabled={loading}>
//             {loading ? "Loading..." : "Load Month Schedules"}
//           </button>
//           <button
//             className="secondary"
//             onClick={() => loadSelectedSnapshot()}
//             disabled={loading || !selectedSnapshotId}
//           >
//             {loading ? "Opening..." : "Open Selected Schedule"}
//           </button>
//         </div>
//       </section>

//       <section className="card">
//         <h2>Progress Bar Graph</h2>
//         <div className="grid" style={{ marginBottom: "1rem" }}>
//           <label>
//             Part
//             <select
//               value={effectiveSelectedPartId}
//               onChange={(e) => setSelectedPartId(e.target.value)}
//               disabled={parts.length === 0}
//             >
//               <option value="">Select part</option>
//               {parts.map((part) => (
//                 <option key={part.partId} value={part.partId}>
//                   {part.partNumber} - {part.partName}
//                 </option>
//               ))}
//             </select>
//           </label>
//         </div>
//         {selectedPart ? (
//           <>
//             <p>
//               {selectedPart.partNumber} - {selectedPart.partName} | Planned{" "}
//               {formatSchedulePrintQty(selectedPart.totalPlannedQty)} | Completed{" "}
//               {formatSchedulePrintQty(selectedPart.totalCompletedQty)}
//             </p>
//             <div style={{ overflowX: "auto" }}>
//               <svg
//                 viewBox={`0 0 ${Math.max(graphPoints.length * 18 + 40, 160)} 180`}
//                 role="img"
//                 aria-label="Monitoring progress graph"
//                 style={{
//                   width: "100%",
//                   minWidth: "560px",
//                   height: "260px",
//                   background:
//                     "linear-gradient(180deg, rgba(24,45,72,0.04), rgba(24,45,72,0.01))",
//                   borderRadius: "16px",
//                 }}
//               >
//                 <line
//                   x1="32"
//                   y1="150"
//                   x2={Math.max(graphPoints.length * 18 + 40, 160) - 10}
//                   y2="150"
//                   stroke="#9aa5b1"
//                   strokeWidth="1"
//                 />
//                 <line
//                   x1="32"
//                   y1="20"
//                   x2="32"
//                   y2="150"
//                   stroke="#9aa5b1"
//                   strokeWidth="1"
//                 />
//                 <text
//                   x="16"
//                   y="18"
//                   fontSize="5"
//                   textAnchor="middle"
//                   fill="#334155"
//                 >
//                   Qty
//                 </text>
//                 <text
//                   x={Math.max(graphPoints.length * 18 + 40, 160) / 2}
//                   y="176"
//                   fontSize="5"
//                   textAnchor="middle"
//                   fill="#334155"
//                 >
//                   Schedule Date
//                 </text>
//                 {yAxisTicks.map((tick) => (
//                   <g key={`${tick.value}-${tick.y}`}>
//                     <line
//                       x1="28"
//                       y1={tick.y}
//                       x2={Math.max(graphPoints.length * 18 + 40, 160) - 10}
//                       y2={tick.y}
//                       stroke="rgba(154,165,177,0.25)"
//                       strokeWidth="0.7"
//                     />
//                     <text
//                       x="24"
//                       y={tick.y + 2}
//                       fontSize="5"
//                       textAnchor="end"
//                       fill="#5b6770"
//                     >
//                       {formatSchedulePrintQty(tick.value)}
//                     </text>
//                   </g>
//                 ))}
//                 {graphPoints.map((point, index) => {
//                   const groupX = 38 + index * 18;
//                   const plannedHeight =
//                     (point.plannedQty / maxGraphValue) * 110;
//                   const completedHeight =
//                     (point.completedQty / maxGraphValue) * 110;
//                   return (
//                     <g key={`${point.dateLabel}-${index}`}>
//                       <rect
//                         x={groupX}
//                         y={150 - plannedHeight}
//                         width="6"
//                         height={plannedHeight}
//                         rx="1"
//                         fill="#224870"
//                       />
//                       <rect
//                         x={groupX + 8}
//                         y={150 - completedHeight}
//                         width="6"
//                         height={completedHeight}
//                         rx="1"
//                         fill="#d96c06"
//                       />
//                       <text
//                         x={groupX + 7}
//                         y="166"
//                         fontSize="5"
//                         textAnchor="middle"
//                         fill="#5b6770"
//                       >
//                         {point.shortDateLabel}
//                       </text>
//                     </g>
//                   );
//                 })}
//               </svg>
//             </div>
//             <div className="actions">
//               <span>Blue: Planned daily qty</span>
//               <span>Orange: Completed daily qty</span>
//             </div>
//           </>
//         ) : (
//           <p>No monitoring graph available yet.</p>
//         )}
//       </section>

//       <section className="card">
//         <h2>Monitoring Matrix</h2>
//         <div className="tableWrap">
//           <table className="reportTable">
//             <thead>
//               <tr>
//                 <th>Date</th>
//                 <th>Day</th>
//                 <th>Working Day</th>
//                 {parts.map((part) => (
//                   <th key={`planned-${part.partId}`}>
//                     {part.partNumber} - {part.partName} Plan
//                   </th>
//                 ))}
//                 {parts.map((part) => (
//                   <th key={`completed-${part.partId}`}>
//                     {part.partNumber} - {part.partName} Done
//                   </th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {days.map((day) => (
//                 <tr key={day.targetDate}>
//                   <td>{formatSchedulePrintDate(day.targetDate)}</td>
//                   <td>{day.dayLabel}</td>
//                   <td>{day.workingDay}</td>
//                   {parts.map((part) => {
//                     const cell = day.cells.find(
//                       (item) => String(item.partId) === String(part.partId),
//                     );
//                     return (
//                       <td key={`plan-${day.targetDate}-${part.partId}`}>
//                         {formatSchedulePrintQty(cell?.plannedQty)}
//                       </td>
//                     );
//                   })}
//                   {parts.map((part) => {
//                     const cell = day.cells.find(
//                       (item) => String(item.partId) === String(part.partId),
//                     );
//                     const key = `${day.targetDate}-${part.partId}`;
//                     return (
//                       <td key={`done-${day.targetDate}-${part.partId}`}>
//                         <input
//                           type="number"
//                           min="0"
//                           step="0.001"
//                           value={drafts[key] ?? ""}
//                           onChange={(e) =>
//                             setDrafts((prev) => ({
//                               ...prev,
//                               [key]: e.target.value,
//                             }))
//                           }
//                           onBlur={(e) =>
//                             updateCompletedQty(
//                               part.partId,
//                               day.targetDate,
//                               e.target.value,
//                             )
//                           }
//                           onKeyDown={(e) => {
//                             if (e.key === "Enter") {
//                               e.currentTarget.blur();
//                             }
//                           }}
//                           disabled={loading}
//                         />
//                       </td>
//                     );
//                   })}
//                 </tr>
//               ))}
//               {days.length === 0 && (
//                 <tr>
//                   <td colSpan={Math.max(3 + parts.length * 2, 4)}>
//                     No monitoring schedule available yet. Load a month and
//                     select a saved main-parts schedule first.
//                   </td>
//                 </tr>
//               )}
//             </tbody>
//           </table>
//         </div>
//       </section>
//     </>
//   );
// }
import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { formatSchedulePrintDate, formatSchedulePrintQty } from "../utils";

function buildGraphPoints(days, partId) {
  return (days || []).map((day) => {
    const cell = (day.cells || []).find(
      (item) => String(item.partId) === String(partId),
    );
    return {
      dateLabel: formatSchedulePrintDate(day.targetDate),
      shortDateLabel: formatSchedulePrintDate(day.targetDate).slice(0, 5),
      plannedQty: Number(cell?.plannedQty || 0),
      completedQty: Number(cell?.completedQty || 0),
    };
  });
}

export default function MonitoringSection({
  activeTab,
  loading,
  message,
  monitoringData,
  snapshotMonth,
  setSnapshotMonth,
  monthOptions,
  snapshotResults,
  selectedSnapshotId,
  setSelectedSnapshotId,
  searchSnapshotsByMonth,
  loadSelectedSnapshot,
  selectedPartId,
  setSelectedPartId,
  updateCompletedQty,
  refreshMonitoring,
}) {
  const parts = monitoringData?.parts || [];
  const days = monitoringData?.days || [];
  const [drafts, setDrafts] = useState({});

  // Controls which view is visible: "matrix" or "graph"
  const [activeView, setActiveView] = useState(null);

  useEffect(() => {
    const nextDrafts = {};
    for (const day of days) {
      for (const cell of day.cells || []) {
        nextDrafts[`${day.targetDate}-${cell.partId}`] = String(
          cell.completedQty ?? "",
        );
      }
    }
    setDrafts(nextDrafts);
  }, [days]);

  const effectiveSelectedPartId =
    selectedPartId || (parts[0] ? String(parts[0].partId) : "");

  const graphPoints = useMemo(
    () => buildGraphPoints(days, effectiveSelectedPartId),
    [days, effectiveSelectedPartId],
  );

  const selectedPart = parts.find(
    (part) => String(part.partId) === String(effectiveSelectedPartId),
  );

  if (activeTab !== "monitoring") {
    return null;
  }

  return (
    <>
      <section className="card">
        <div className="actions">
          <div>
            <h2>Monitoring</h2>
            <p>
              Track planned vs completed quantities from any saved main-parts
              schedule.
            </p>
          </div>
          <button onClick={refreshMonitoring} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh Monitoring"}
          </button>
        </div>

        <div className="grid">
          <label>
            Month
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
          </label>
          <label>
            Schedule
            <select
              value={selectedSnapshotId}
              onChange={(e) => setSelectedSnapshotId(e.target.value)}
              disabled={snapshotResults.length === 0}
            >
              <option value="">Select schedule</option>
              {snapshotResults.map((item) => (
                <option key={item.id} value={item.id}>
                  ID {item.id} | Generated {item.generatedDate} | Rows{" "}
                  {item.totalRows} | For {item.generatedFor || "-"}
                </option>
              ))}
            </select>
          </label>
        </div>
        {message?.text && (
          <section className={`notice ${message.type}`}>{message.text}</section>
        )}
        <div className="actions">
          <button onClick={searchSnapshotsByMonth} disabled={loading}>
            {loading ? "Loading..." : "Load Month Schedules"}
          </button>
          <button
            className="secondary"
            onClick={() => {
              loadSelectedSnapshot();
              setActiveView("matrix");
            }}
            disabled={loading || !selectedSnapshotId}
          >
            {loading ? "Opening..." : "Open Selected Schedule"}
          </button>

          <button
            className={activeView === "graph" ? "primary" : "secondary"}
            onClick={() => setActiveView("graph")}
            disabled={loading || days.length === 0}
          >
            Show Graph
          </button>
          <button
            className={activeView === "matrix" ? "primary" : "secondary"}
            onClick={() => setActiveView("matrix")}
            disabled={loading || days.length === 0}
          >
            Matrix View
          </button>
        </div>
      </section>

      {/* --- GRAPH VIEW --- */}
      {activeView === "graph" && (
        <section className="card">
          <h2>Progress Bar Graph</h2>
          <div className="grid" style={{ marginBottom: "1rem" }}>
            <label>
              Part
              <select
                value={effectiveSelectedPartId}
                onChange={(e) => setSelectedPartId(e.target.value)}
                disabled={parts.length === 0}
              >
                <option value="">Select part</option>
                {parts.map((part) => (
                  <option key={part.partId} value={part.partId}>
                    {part.partNumber} - {part.partName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedPart ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontWeight: "700",
                    fontSize: "1.1rem",
                    color: "#1e293b",
                  }}
                >
                  {selectedPart.partNumber} - {selectedPart.partName}
                </p>
                <div style={{ display: "flex", gap: "12px" }}>
                  <span
                    className="statPill"
                    style={{
                      background: "#f1f5f9",
                      color: "#475569",
                      border: "1px solid #cbd5e1",
                    }}
                  >
                    Total Planned:{" "}
                    {formatSchedulePrintQty(selectedPart.totalPlannedQty)}
                  </span>
                  <span
                    className="statPill"
                    style={{
                      background: "#eff6ff",
                      color: "#1d4ed8",
                      border: "1px solid #bfdbfe",
                    }}
                  >
                    Total Completed:{" "}
                    {formatSchedulePrintQty(selectedPart.totalCompletedQty)}
                  </span>
                </div>
              </div>

              <div
                style={{ width: "100%", height: "500px", marginTop: "30px" }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={graphPoints}
                    margin={{ top: 10, right: 10, left: 0, bottom: 25 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis
                      dataKey="shortDateLabel"
                      tick={{ fill: "#64748b", fontSize: 13 }}
                      tickLine={false}
                      axisLine={{ stroke: "#cbd5e1" }}
                      dy={10}
                    />
                    <YAxis
                      tick={{ fill: "#64748b", fontSize: 13 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => formatSchedulePrintQty(value)}
                    />
                    <Tooltip
                      cursor={{ fill: "#f8fafc" }}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                        padding: "12px",
                      }}
                      formatter={(value, name) => [
                        formatSchedulePrintQty(value),
                        name === "plannedQty" ? "Planned Qty" : "Completed Qty",
                      ]}
                      labelStyle={{
                        fontWeight: "bold",
                        color: "#0f172a",
                        marginBottom: "8px",
                      }}
                    />
                    <Legend
                      wrapperStyle={{ paddingTop: "20px" }}
                      formatter={(value) => (
                        <span
                          style={{
                            color: "#475569",
                            fontWeight: 600,
                            fontSize: "14px",
                          }}
                        >
                          {value === "plannedQty" ? "Planned" : "Completed"}
                        </span>
                      )}
                    />
                    <Bar
                      dataKey="plannedQty"
                      name="plannedQty"
                      fill="#94a3b8"
                      radius={[6, 6, 0, 0]}
                      barSize={36}
                    />
                    <Bar
                      dataKey="completedQty"
                      name="completedQty"
                      fill="#3b82f6"
                      radius={[6, 6, 0, 0]}
                      barSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <p>No monitoring graph available yet.</p>
          )}
        </section>
      )}

      {/* --- MATRIX VIEW --- */}
      {activeView === "matrix" && (
        <section className="card">
          <h2>Monitoring Matrix</h2>
          <div className="tableWrap">
            <table className="reportTable">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Day</th>
                  <th>Working Day</th>
                  {parts.map((part) => (
                    <th key={`planned-${part.partId}`}>
                      {part.partNumber} - {part.partName} Plan
                    </th>
                  ))}
                  {parts.map((part) => (
                    <th key={`completed-${part.partId}`}>
                      {part.partNumber} - {part.partName} Done
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day.targetDate}>
                    <td>{formatSchedulePrintDate(day.targetDate)}</td>
                    <td>{day.dayLabel}</td>
                    <td>{day.workingDay}</td>
                    {parts.map((part) => {
                      const cell = day.cells.find(
                        (item) => String(item.partId) === String(part.partId),
                      );
                      return (
                        <td key={`plan-${day.targetDate}-${part.partId}`}>
                          {formatSchedulePrintQty(cell?.plannedQty)}
                        </td>
                      );
                    })}
                    {parts.map((part) => {
                      const cell = day.cells.find(
                        (item) => String(item.partId) === String(part.partId),
                      );
                      const key = `${day.targetDate}-${part.partId}`;
                      return (
                        <td key={`done-${day.targetDate}-${part.partId}`}>
                          <input
                            type="number"
                            min="0"
                            step="0.001"
                            value={drafts[key] ?? ""}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [key]: e.target.value,
                              }))
                            }
                            onBlur={(e) =>
                              updateCompletedQty(
                                part.partId,
                                day.targetDate,
                                e.target.value,
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.currentTarget.blur();
                              }
                            }}
                            disabled={loading}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {days.length === 0 && (
                  <tr>
                    <td colSpan={Math.max(3 + parts.length * 2, 4)}>
                      No monitoring schedule available yet. Load a month and
                      select a saved main-parts schedule first.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
