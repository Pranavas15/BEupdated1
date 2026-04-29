// import { useEffect, useMemo, useRef, useState } from "react";
// import DxfParser from "dxf-parser";
// import { Viewer } from "three-dxf";
// import MonitoringSection from "./components/MonitoringSection";
// import PartsSection from "./components/PartsSection";
// import PartsScheduleSection from "./components/PartsScheduleSection";
// import BomSection from "./components/BomSection";
// import { useLocation, useNavigate } from "react-router-dom";
// import { apiFetch, apiUrl } from "./api";
// import {
//   normalizeThicknessValue,
//   flattenParts,
//   formatSchedulePrintDate,
//   formatSchedulePrintDay,
//   formatSchedulePrintQty,
//   parseOptionalPositiveNumber,
//   createEmptySubpartRow,
//   isAllowedDesignFileName,
// } from "./utils";

// const today = new Date().toISOString().slice(0, 10);
// const emptyMessage = { type: "", text: "" };

// function roundQty(value) {
//   return Math.round(Number(value || 0) * 1000) / 1000;
// }

// function buildPrintableSchedule(rows, partsById) {
//   const rowsByDate = new Map();
//   const partNames = new Set();

//   for (const row of rows || []) {
//     if (!row?.targetDate || !row?.partName) {
//       continue;
//     }

//     const dateKey = row.targetDate;
//     const part = partsById.get(Number(row.referenceId));
//     const partNumber = (part?.partNumber || "").trim();
//     const partName = row.partName.trim();
//     const partLabel = partNumber ? `${partNumber} - ${partName}` : partName;
//     const dailyQty = Number(row.dailyQty ?? 0);

//     if (!rowsByDate.has(dateKey)) {
//       rowsByDate.set(dateKey, new Map());
//     }
//     const qtyByPart = rowsByDate.get(dateKey);
//     qtyByPart.set(
//       partLabel,
//       (qtyByPart.get(partLabel) || 0) +
//         (Number.isFinite(dailyQty) ? dailyQty : 0),
//     );
//     partNames.add(partLabel);
//   }

//   const orderedPartNames = [...partNames].sort((a, b) =>
//     a.localeCompare(b, undefined, { sensitivity: "base" }),
//   );

//   const orderedRows = [...rowsByDate.entries()]
//     .sort(([left], [right]) => left.localeCompare(right))
//     .map(([dateKey, qtyByPart], index) => ({
//       dateKey,
//       dateLabel: formatSchedulePrintDate(dateKey),
//       dayLabel: formatSchedulePrintDay(dateKey),
//       workingDay: index + 1,
//       qtyByPart,
//     }));

//   return {
//     partNames: orderedPartNames,
//     rows: orderedRows,
//   };
// }

// function collectDescendantBomRows(part, baseQty, level, factor, accumulator) {
//   for (const child of part?.subparts || []) {
//     const bomQty = Number(child?.bomQty ?? 0);
//     if (!Number.isFinite(bomQty) || bomQty <= 0) {
//       continue;
//     }

//     const childFactor = roundQty(factor * bomQty);
//     const requiredQty = roundQty(baseQty * bomQty);
//     const existing = accumulator.get(child.id);

//     accumulator.set(child.id, {
//       id: child.id,
//       name: child.name || `Part ${child.id}`,
//       partNumber: child.partNumber || "-",
//       thickness: child.thickness || "-",
//       level,
//       factor: childFactor,
//       totalQty: roundQty((existing?.totalQty || 0) + requiredQty),
//     });

//     collectDescendantBomRows(
//       child,
//       requiredQty,
//       level + 1,
//       childFactor,
//       accumulator,
//     );
//   }
// }

// function isMainPartsScheduleSnapshot(snapshot) {
//   const generatedFor = (snapshot?.generatedFor || "").trim().toLowerCase();
//   return generatedFor === "main parts schedule";
// }

// function summarizePartScheduleRows(rows) {
//   const normalizedRows = Array.isArray(rows) ? rows : [];
//   const selectedIds = [
//     ...new Set(
//       normalizedRows
//         .map((row) => Number(row?.referenceId))
//         .filter((id) => Number.isFinite(id) && id > 0),
//     ),
//   ];
//   const qtyById = {};
//   for (const id of selectedIds) {
//     const rowsForPart = normalizedRows.filter(
//       (row) => Number(row?.referenceId) === id,
//     );
//     const totalQtyFromRow = rowsForPart.find((row) =>
//       Number.isFinite(Number(row?.totalQty)),
//     )?.totalQty;
//     const totalQty =
//       totalQtyFromRow != null
//         ? roundQty(totalQtyFromRow)
//         : roundQty(
//             rowsForPart.reduce(
//               (sum, row) => sum + Number(row?.dailyQty || 0),
//               0,
//             ),
//           );
//     qtyById[id] = String(totalQty);
//   }
//   return {
//     rows: normalizedRows,
//     selectedIds,
//     qtyById,
//   };
// }

// function App() {
//   const location = useLocation();
//   const navigate = useNavigate();
//   const normalizedPath = location.pathname.replace(/\/+$/u, "") || "/";
//   const activeTab = /(^|\/)monitoring(?:\/|$)/u.test(normalizedPath)
//     ? "monitoring"
//     : /(^|\/)parts-schedule(?:\/|$)/u.test(normalizedPath)
//       ? "parts-schedule"
//       : /(^|\/)bom(?:\/|$)/u.test(normalizedPath)
//         ? "bom"
//         : /(^|\/)parts(?:\/|$)/u.test(normalizedPath)
//           ? "parts"
//           : "parts-schedule";

//   const [loading, setLoading] = useState(false);

//   const [allParts, setAllParts] = useState([]);
//   const [partsCatalog, setPartsCatalog] = useState([]);
//   const [partTree, setPartTree] = useState([]);
//   const [partsLoading, setPartsLoading] = useState(false);
//   const [partResponseText, setPartResponseText] = useState(
//     "No parts action yet.",
//   );
//   const [partsFormMessage, setPartsFormMessage] = useState({
//     type: "",
//     text: "",
//   });
//   const [partsFormContext, setPartsFormContext] = useState("global");
//   const [searchBy, setSearchBy] = useState("all");
//   const [searchText, setSearchText] = useState("");
//   const [partsCompanyCodeFilter, setPartsCompanyCodeFilter] = useState("");
//   const [thicknessSort, setThicknessSort] = useState("none");
//   const [partsPageMode, setPartsPageMode] = useState("manage");
//   const [partsPage, setPartsPage] = useState(0);
//   const [partsSize, setPartsSize] = useState(50);
//   const [partsTotalPages, setPartsTotalPages] = useState(1);

//   const [newPartName, setNewPartName] = useState("");
//   const [newPartCompanyCode, setNewPartCompanyCode] = useState("BE");
//   const [newPartThickness, setNewPartThickness] = useState("");
//   const [newPartParentId, setNewPartParentId] = useState("");
//   const [newPartSubpartsJson, setNewPartSubpartsJson] = useState("[]");
//   const [newPartSubparts, setNewPartSubparts] = useState([
//     createEmptySubpartRow(),
//   ]);
//   const [newPartDesignFile, setNewPartDesignFile] = useState(null);

//   const [newSubpartParentInput, setNewSubpartParentInput] = useState("");
//   const [newSubpartName, setNewSubpartName] = useState("");
//   const [newSubpartThickness, setNewSubpartThickness] = useState("");
//   const [newSubpartBomQty, setNewSubpartBomQty] = useState("");
//   const [newSubpartDesignFile, setNewSubpartDesignFile] = useState(null);
//   const [designPartId, setDesignPartId] = useState("");
//   const [designFile, setDesignFile] = useState(null);
//   const [editingPart, setEditingPart] = useState(null);
//   const [editName, setEditName] = useState("");
//   const [editCompanyCode, setEditCompanyCode] = useState("BE");
//   const [editThickness, setEditThickness] = useState("");
//   const [editBomQty, setEditBomQty] = useState("");
//   const [editParentId, setEditParentId] = useState("");
//   const [editDesignFile, setEditDesignFile] = useState(null);
//   const [inlineDesignPartId, setInlineDesignPartId] = useState(null);
//   const [inlineDesignFile, setInlineDesignFile] = useState(null);
//   const [previewOpen, setPreviewOpen] = useState(false);
//   const [previewPart, setPreviewPart] = useState(null);
//   const [previewContext, setPreviewContext] = useState("parts");
//   const [previewFileName, setPreviewFileName] = useState("");
//   const [previewIsDwg, setPreviewIsDwg] = useState(false);
//   const [previewLoading, setPreviewLoading] = useState(false);
//   const [previewError, setPreviewError] = useState("");
//   const [previewDxf, setPreviewDxf] = useState(null);
//   const [previewUploadFile, setPreviewUploadFile] = useState(null);
//   const [subpartsViewerOpen, setSubpartsViewerOpen] = useState(false);
//   const [subpartsViewerRootId, setSubpartsViewerRootId] = useState(null);
//   const [subpartsViewerTitle, setSubpartsViewerTitle] = useState("");
//   const [subpartsViewerRows, setSubpartsViewerRows] = useState([]);
//   const [subpartsViewerLoading, setSubpartsViewerLoading] = useState(false);
//   const [subpartsViewerError, setSubpartsViewerError] = useState("");
//   const [subpartsEditingId, setSubpartsEditingId] = useState(null);
//   const [subpartsEditName, setSubpartsEditName] = useState("");
//   const [subpartsEditThickness, setSubpartsEditThickness] = useState("");
//   const [subpartsEditBomQty, setSubpartsEditBomQty] = useState("");
//   const [subpartsEditParentId, setSubpartsEditParentId] = useState("");
//   const [subpartsDesignPartId, setSubpartsDesignPartId] = useState(null);
//   const [subpartsDesignFile, setSubpartsDesignFile] = useState(null);
//   const [partsScheduleStartDate, setPartsScheduleStartDate] = useState(today);
//   const [partsScheduleWorkingDays, setPartsScheduleWorkingDays] = useState("5");
//   const [partsScheduleSelectedPartIds, setPartsScheduleSelectedPartIds] =
//     useState([]);
//   const [partsScheduleQtyByPartId, setPartsScheduleQtyByPartId] = useState({});
//   const [partsScheduleRows, setPartsScheduleRows] = useState([]);
//   const [partsScheduleStatusText, setPartsScheduleStatusText] = useState(
//     "No main-parts schedule generated yet.",
//   );
//   const [monitoringData, setMonitoringData] = useState({
//     snapshotId: null,
//     generatedDate: "",
//     generatedAt: "",
//     generatedFor: "",
//     totalRows: 0,
//     parts: [],
//     days: [],
//   });
//   const [monitoringLoading, setMonitoringLoading] = useState(false);
//   const [monitoringMessage, setMonitoringMessage] = useState(emptyMessage);
//   const [monitoringSnapshotMonth, setMonitoringSnapshotMonth] = useState(
//     today.slice(0, 7),
//   );
//   const [monitoringSnapshotResults, setMonitoringSnapshotResults] = useState(
//     [],
//   );
//   const [monitoringSelectedSnapshotId, setMonitoringSelectedSnapshotId] =
//     useState("");
//   const [monitoringSelectedPartId, setMonitoringSelectedPartId] = useState("");
//   const [partsScheduleFormMessage, setPartsScheduleFormMessage] =
//     useState(emptyMessage);
//   const [partsSchedulePageMode, setPartsSchedulePageMode] = useState("manage");
//   const [partsSchedulePrintTitle, setPartsSchedulePrintTitle] = useState(
//     "Main Parts Schedule",
//   );
//   const [partsScheduleSnapshotMonth, setPartsScheduleSnapshotMonth] = useState(
//     today.slice(0, 7),
//   );
//   const [
//     partsScheduleSnapshotGeneratedDate,
//     setPartsScheduleSnapshotGeneratedDate,
//   ] = useState(today);
//   const [partsScheduleSnapshotTargetDate, setPartsScheduleSnapshotTargetDate] =
//     useState(today);
//   const [partsScheduleSnapshotResults, setPartsScheduleSnapshotResults] =
//     useState([]);
//   const [partsScheduleSelectedSnapshotId, setPartsScheduleSelectedSnapshotId] =
//     useState("");
//   const [bomSnapshotMonth, setBomSnapshotMonth] = useState(today.slice(0, 7));
//   const [bomSnapshotGeneratedDate, setBomSnapshotGeneratedDate] =
//     useState(today);
//   const [bomSnapshotTargetDate, setBomSnapshotTargetDate] = useState(today);
//   const [bomSnapshotResults, setBomSnapshotResults] = useState([]);
//   const [bomSelectedSnapshotId, setBomSelectedSnapshotId] = useState("");
//   const [bomFormMessage, setBomFormMessage] = useState(emptyMessage);
//   const [bomStatusText, setBomStatusText] = useState(
//     "No BOM schedule selected yet.",
//   );
//   const [bomSelectedScheduleRows, setBomSelectedScheduleRows] = useState([]);
//   const [bomSelectedScheduleTitle, setBomSelectedScheduleTitle] = useState("");
//   const [bomSelectedPartId, setBomSelectedPartId] = useState("");
//   const [bomGeneratedPartId, setBomGeneratedPartId] = useState(null);
//   const previewCanvasRef = useRef(null);
//   const previewViewerRef = useRef(null);

//   const partsById = useMemo(() => {
//     const map = new Map();
//     for (const part of partsCatalog) {
//       map.set(part.id, part);
//     }
//     return map;
//   }, [partsCatalog]);

//   const availableThicknesses = useMemo(() => {
//     const vals = new Set();
//     for (const part of partsCatalog) {
//       if (part.thickness && part.thickness.trim()) {
//         vals.add(part.thickness.trim());
//       }
//     }
//     return [...vals].sort((a, b) =>
//       a.localeCompare(b, undefined, { sensitivity: "base" }),
//     );
//   }, [partsCatalog]);

//   const rootParts = useMemo(() => {
//     const source =
//       partTree.length > 0
//         ? partTree
//         : partsCatalog.filter((part) => part.parentId == null);
//     return [...source].sort((a, b) =>
//       (a.name || "").localeCompare(b.name || "", undefined, {
//         sensitivity: "base",
//       }),
//     );
//   }, [partTree, partsCatalog]);

//   const partTreeById = useMemo(() => {
//     const map = new Map();
//     const visit = (part) => {
//       if (!part?.id) {
//         return;
//       }
//       map.set(part.id, part);
//       for (const child of part.subparts || []) {
//         visit(child);
//       }
//     };
//     for (const root of partTree) {
//       visit(root);
//     }
//     return map;
//   }, [partTree]);

//   const printablePartsSchedule = useMemo(
//     () => buildPrintableSchedule(partsScheduleRows, partsById),
//     [partsScheduleRows, partsById],
//   );

//   const availableCompanyCodes = useMemo(() => {
//     return [
//       ...new Set(
//         partsCatalog
//           .map((part) => (part.companyCode || "").trim())
//           .filter(Boolean),
//       ),
//     ].sort((left, right) => left.localeCompare(right));
//   }, [partsCatalog]);

//   const monitoringMonthOptions = useMemo(() => {
//     const months = [];
//     const todayDate = new Date();
//     for (let index = -12; index <= 12; index += 1) {
//       const monthDate = new Date(
//         todayDate.getFullYear(),
//         todayDate.getMonth() + index,
//         1,
//       );
//       const year = monthDate.getFullYear();
//       const month = String(monthDate.getMonth() + 1).padStart(2, "0");
//       months.push(`${year}-${month}`);
//     }
//     if (monitoringSnapshotMonth && !months.includes(monitoringSnapshotMonth)) {
//       months.push(monitoringSnapshotMonth);
//     }
//     return [...new Set(months)].sort((left, right) =>
//       right.localeCompare(left),
//     );
//   }, [monitoringSnapshotMonth]);

//   const designPartOptions = useMemo(() => {
//     return [...partsCatalog]
//       .sort((left, right) => {
//         const byNumber = (left.partNumber || "").localeCompare(
//           right.partNumber || "",
//           undefined,
//           { sensitivity: "base" },
//         );
//         if (byNumber !== 0) return byNumber;
//         return (left.name || "").localeCompare(right.name || "", undefined, {
//           sensitivity: "base",
//         });
//       })
//       .map((part) => ({
//         id: part.id,
//         label: `${part.partNumber || `Part ${part.id}`} - ${part.name || "-"}`,
//       }));
//   }, [partsCatalog]);

//   const bomAvailableParts = useMemo(() => {
//     const partIds = [
//       ...new Set(
//         bomSelectedScheduleRows
//           .map((row) => Number(row?.referenceId))
//           .filter((id) => Number.isFinite(id) && id > 0),
//       ),
//     ];

//     return partIds
//       .map((id) => {
//         const scheduleRowsForPart = bomSelectedScheduleRows.filter(
//           (row) => Number(row?.referenceId) === id,
//         );
//         const totalQty = roundQty(
//           scheduleRowsForPart.reduce(
//             (sum, row) => sum + Number(row?.dailyQty || 0),
//             0,
//           ),
//         );
//         const part = partTreeById.get(id);
//         return {
//           id,
//           name: part?.name || scheduleRowsForPart[0]?.partName || `Part ${id}`,
//           partNumber: part?.partNumber || "-",
//           totalQty,
//         };
//       })
//       .sort((a, b) =>
//         a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
//       );
//   }, [bomSelectedScheduleRows, partTreeById]);

//   const bomSummary = useMemo(() => {
//     const parentGroups = [];
//     const overallMap = new Map();
//     const scheduleParentIds =
//       bomGeneratedPartId != null ? [Number(bomGeneratedPartId)] : [];

//     for (const rootId of scheduleParentIds) {
//       const rootPart = partTreeById.get(rootId);
//       if (!rootPart) {
//         continue;
//       }

//       const scheduleRowsForParent = bomSelectedScheduleRows.filter(
//         (row) => Number(row.referenceId) === Number(rootId),
//       );
//       if (scheduleRowsForParent.length === 0) {
//         continue;
//       }

//       const itemMap = new Map();
//       let totalParentQty = 0;
//       for (const row of scheduleRowsForParent) {
//         const dailyQty = Number(row.dailyQty ?? 0);
//         if (!Number.isFinite(dailyQty) || dailyQty <= 0) {
//           continue;
//         }
//         totalParentQty = roundQty(totalParentQty + dailyQty);
//         collectDescendantBomRows(rootPart, dailyQty, 1, 1, itemMap);
//       }

//       const items = [...itemMap.values()].sort((a, b) => {
//         if (a.level !== b.level) {
//           return a.level - b.level;
//         }
//         return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
//       });

//       for (const item of items) {
//         const existing = overallMap.get(item.id);
//         overallMap.set(item.id, {
//           ...item,
//           totalQty: roundQty((existing?.totalQty || 0) + item.totalQty),
//         });
//       }

//       parentGroups.push({
//         parentId: rootPart.id,
//         parentName: rootPart.name || `Part ${rootPart.id}`,
//         parentPartNumber: rootPart.partNumber || "-",
//         parentThickness: rootPart.thickness || "-",
//         totalParentQty,
//         items,
//       });
//     }

//     const overallItems = [...overallMap.values()].sort((a, b) =>
//       a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
//     );

//     return {
//       parentGroups,
//       overallItems,
//       hasData:
//         parentGroups.some((group) => group.items.length > 0) ||
//         overallItems.length > 0,
//     };
//   }, [bomGeneratedPartId, partTreeById, bomSelectedScheduleRows]);

//   useEffect(() => {
//     if (!bomSelectedSnapshotId && partsScheduleRows.length > 0) {
//       setBomSelectedScheduleRows(partsScheduleRows);
//       setBomSelectedScheduleTitle(partsSchedulePrintTitle || "");
//       setBomSelectedPartId("");
//       setBomGeneratedPartId(null);
//       setBomStatusText("Using the latest generated Main Parts Schedule.");
//     }
//   }, [bomSelectedSnapshotId, partsScheduleRows, partsSchedulePrintTitle]);

//   useEffect(() => {
//     if (
//       bomGeneratedPartId != null &&
//       String(bomSelectedPartId || "") !== String(bomGeneratedPartId)
//     ) {
//       setBomGeneratedPartId(null);
//     }
//   }, [bomSelectedPartId, bomGeneratedPartId]);

//   useEffect(() => {
//     function cleanupPrintMode() {
//       document.body.classList.remove("printing-schedule");
//     }

//     window.addEventListener("afterprint", cleanupPrintMode);
//     return () => {
//       window.removeEventListener("afterprint", cleanupPrintMode);
//       cleanupPrintMode();
//     };
//   }, []);

//   async function callPartsApi(url, page = 0, size = partsSize) {
//     setPartsFormContext("searchParts");
//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       const hasParams = url.includes("?");
//       const fetchUrl =
//         url === "/api/parts" || url.startsWith("/api/parts/search")
//           ? `${url}${hasParams ? "&" : "?"}page=${page}&size=${size}`
//           : url;

//       const { status, data: json } = await apiFetch(fetchUrl);
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];

//       let rawParts = data;
//       if (data && typeof data === "object" && Array.isArray(data.content)) {
//         rawParts = data.content;
//         setPartsTotalPages(data.totalPages || 1);
//         setPartsPage(data.number || 0);
//       } else {
//         setPartsTotalPages(1);
//         setPartsPage(0);
//       }

//       const flat = Array.isArray(rawParts)
//         ? rawParts
//         : flattenParts([rawParts]);
//       setAllParts(flat);
//       if (url === "/api/parts") {
//         setPartsCatalog(flat);
//       }
//       setPartsFormMessage({
//         type: "success",
//         text: json?.message || `Loaded ${flat.length} part(s).`,
//       });
//       setPartResponseText(
//         JSON.stringify({ status, count: flat.length }, null, 2),
//       );
//     } catch (error) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Network error while loading parts.",
//       });
//       setPartResponseText(`Request failed: ${error.message}`);
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   function changePartsPage(newPage) {
//     if (newPage < 0 || newPage >= partsTotalPages) return;
//     if (searchBy !== "all" && searchText.trim()) {
//       const term = searchText.trim();
//       if (searchBy === "name") {
//         callPartsApi(
//           `/api/parts/search/name?name=${encodeURIComponent(term)}`,
//           newPage,
//           partsSize,
//         );
//       } else if (searchBy === "thickness") {
//         const normalized = normalizeThicknessValue(term);
//         callPartsApi(
//           `/api/parts/search?thickness=${encodeURIComponent(normalized)}`,
//           newPage,
//           partsSize,
//         );
//       } else if (searchBy === "id") {
//         callPartsApi(
//           `/api/parts/${encodeURIComponent(term)}`,
//           newPage,
//           partsSize,
//         );
//       }
//     } else {
//       callPartsApi("/api/parts", newPage, partsSize);
//     }
//   }

//   async function refreshPartsCatalog() {
//     try {
//       const { data: json } = await apiFetch("/api/parts?page=0&size=1000");
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];
//       const rawParts = data?.content || data;
//       const flat = Array.isArray(rawParts)
//         ? rawParts
//         : flattenParts([rawParts]);
//       setPartsCatalog(flat);

//       const treeResponse = await apiFetch("/api/parts/tree");
//       const treeData =
//         treeResponse.data?.status === "success" &&
//         treeResponse.data.data !== undefined
//           ? treeResponse.data.data
//           : treeResponse.data || [];
//       setPartTree(Array.isArray(treeData) ? treeData : []);
//     } catch {
//       // silently ignore background catalog refresh failures
//     }
//   }

//   async function createPart(payload, parentId) {
//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       const parentParam = parentId
//         ? `?parentId=${encodeURIComponent(parentId)}`
//         : "";
//       const {
//         status,
//         text,
//         data: json,
//       } = await apiFetch(`/api/parts${parentParam}`, {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify(payload),
//       });

//       const createdPart =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;

//       setPartsFormMessage({
//         type: "success",
//         text: json?.message || "Part saved successfully.",
//       });
//       setPartResponseText(`status: ${status}\n${text}`);
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//       return createdPart;
//     } catch (error) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Network error while saving part.",
//       });
//       setPartResponseText(`Create failed: ${error.message}`);
//       return null;
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   function generatePartSchedule() {
//     setScheduleFormContext("generatePart");
//     const partInput = partId.trim();
//     if (!partInput) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Part ID or exact Part Name is required.",
//       });
//       setResponseText("Please enter a part id or exact part name.");
//       return;
//     }

//     let resolvedPartId = partInput;
//     let resolvedPartName = "";
//     if (!/^\d+$/u.test(partInput)) {
//       const matches = partsCatalog.filter(
//         (p) => (p.name || "").trim().toLowerCase() === partInput.toLowerCase(),
//       );
//       if (matches.length === 0) {
//         setScheduleFormMessage({
//           type: "error",
//           text: "Part name not found. Enter a valid ID or exact name.",
//         });
//         return;
//       }
//       if (matches.length > 1) {
//         setScheduleFormMessage({
//           type: "error",
//           text: "Part name is not unique. Please enter Part ID.",
//         });
//         return;
//       }
//       resolvedPartId = String(matches[0].id);
//       resolvedPartName = matches[0].name || "";
//     } else {
//       const found = partsById.get(Number(partInput));
//       resolvedPartName = found?.name || `Part ${partInput}`;
//     }

//     if (!qty || Number(qty) <= 0) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Qty must be greater than 0.",
//       });
//       return;
//     }
//     if (!startDate) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Start date is required.",
//       });
//       return;
//     }
//     if (!workingDays || Number(workingDays) < 1) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Working days must be at least 1.",
//       });
//       return;
//     }
//     const monthText = startDate ? startDate.slice(0, 7) : "";
//     setSchedulePrintTitle(
//       `Schedule - ${resolvedPartName || `Part ${resolvedPartId}`} - ${monthText || "N/A"}`,
//     );
//     setSchedulePageMode("results");
//     callApi(`/api/schedules/parts/${resolvedPartId}`, {
//       method: "POST",
//       body: JSON.stringify(requestBody),
//     });
//   }

//   function generateThicknessBatch() {
//     setScheduleFormContext("generateThicknessBatch");
//     const thickness = normalizeThicknessValue(thicknessBatchThickness);
//     if (!thickness) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Select thickness first.",
//       });
//       return;
//     }
//     if (!thicknessBatchStartDate) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Start date is required.",
//       });
//       return;
//     }
//     if (!thicknessBatchWorkingDays || Number(thicknessBatchWorkingDays) < 1) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Working days must be at least 1.",
//       });
//       return;
//     }
//     if (thicknessBatchSelectedPartIds.length === 0) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Select at least one part for thickness batch.",
//       });
//       return;
//     }

//     const partQtys = thicknessBatchSelectedPartIds.map((id) => ({
//       partId: id,
//       qty: Number(thicknessBatchQtyByPartId[id] || 0),
//     }));
//     if (partQtys.some((p) => !p.qty || p.qty <= 0)) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "All selected part quantities must be greater than 0.",
//       });
//       return;
//     }

//     setSchedulePrintTitle(
//       `Schedule - Thickness Batch - ${thicknessBatchStartDate ? thicknessBatchStartDate.slice(0, 7) : "N/A"}`,
//     );
//     setSchedulePageMode("results");
//     callApi("/api/schedules/thickness/batch", {
//       method: "POST",
//       body: JSON.stringify({
//         thickness,
//         startDate: thicknessBatchStartDate,
//         workingDays: Number(thicknessBatchWorkingDays),
//         partQtys,
//       }),
//     });
//   }

//   function generateThicknessSchedule() {
//     setScheduleFormContext("generateThickness");
//     const thickness = normalizeThicknessValue(thicknessSchedule);
//     if (!thickness) {
//       setScheduleFormMessage({ type: "error", text: "Thickness is required." });
//       setResponseText("Please enter thickness.");
//       return;
//     }
//     if (!qty || Number(qty) <= 0) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Qty must be greater than 0.",
//       });
//       return;
//     }
//     setSchedulePrintTitle(
//       `Schedule - ${thickness} - ${startDate ? startDate.slice(0, 7) : "N/A"}`,
//     );
//     setSchedulePageMode("results");
//     callApi(`/api/schedules/parts/thickness/${encodeURIComponent(thickness)}`, {
//       method: "POST",
//       body: JSON.stringify(requestBody),
//     });
//   }

//   function generateBatchSchedule() {
//     setScheduleFormContext("generateBatch");
//     if (!batchStartDate) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Start date is required.",
//       });
//       return;
//     }
//     if (!batchWorkingDays || Number(batchWorkingDays) < 1) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Working days must be at least 1.",
//       });
//       return;
//     }
//     if (batchSelectedPartIds.length === 0) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Select at least one part for batch schedule.",
//       });
//       return;
//     }
//     const partSchedules = batchSelectedPartIds.map((id) => ({
//       partId: id,
//       qty: Number(batchQtyByPartId[id] || 0),
//     }));
//     if (partSchedules.some((p) => !p.qty || p.qty <= 0)) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "All selected part quantities must be greater than 0.",
//       });
//       return;
//     }
//     setSchedulePrintTitle(
//       `Schedule - Batch - ${batchStartDate ? batchStartDate.slice(0, 7) : "N/A"}`,
//     );
//     setSchedulePageMode("results");
//     callApi("/api/schedules/batch", {
//       method: "POST",
//       body: JSON.stringify({
//         startDate: batchStartDate,
//         workingDays: Number(batchWorkingDays),
//         partSchedules,
//       }),
//     });
//   }

//   async function generatePartsSchedule() {
//     setPartsScheduleFormMessage(emptyMessage);

//     if (!partsScheduleStartDate) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Start date is required.",
//       });
//       return;
//     }
//     if (!partsScheduleWorkingDays || Number(partsScheduleWorkingDays) < 1) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Working days must be at least 1.",
//       });
//       return;
//     }
//     if (partsScheduleSelectedPartIds.length === 0) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Select at least one main part.",
//       });
//       return;
//     }

//     const partSchedules = partsScheduleSelectedPartIds.map((id) => ({
//       partId: id,
//       qty: Number(partsScheduleQtyByPartId[id] || 0),
//     }));
//     if (partSchedules.some((item) => !item.qty || item.qty <= 0)) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "All selected main-part quantities must be greater than 0.",
//       });
//       return;
//     }
//     if (partSchedules.some((item) => !Number.isInteger(item.qty))) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Main-part schedule quantities must be whole numbers.",
//       });
//       return;
//     }

//     setLoading(true);
//     try {
//       const { data: json } = await apiFetch("/api/schedules/main-parts/batch", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           startDate: partsScheduleStartDate,
//           workingDays: Number(partsScheduleWorkingDays),
//           partSchedules,
//         }),
//       });
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];
//       const { rows, selectedIds } = summarizePartScheduleRows(data);
//       const scheduleMonth = partsScheduleStartDate
//         ? partsScheduleStartDate.slice(0, 7)
//         : "";
//       const qtyById = Object.fromEntries(
//         partSchedules.map((item) => [item.partId, String(item.qty)]),
//       );

//       setPartsScheduleRows(rows);
//       setPartsScheduleSelectedPartIds(selectedIds);
//       setPartsScheduleQtyByPartId(qtyById);
//       setPartsScheduleStatusText(
//         `Loaded ${rows.length} main-part schedule row(s).`,
//       );
//       setPartsSchedulePrintTitle(
//         `Main Parts Schedule - ${scheduleMonth || "N/A"}`,
//       );
//       setPartsScheduleSnapshotMonth(scheduleMonth);
//       setPartsScheduleSnapshotTargetDate(partsScheduleStartDate);
//       setBomSnapshotMonth(scheduleMonth);
//       setBomSnapshotTargetDate(partsScheduleStartDate);
//       setPartsScheduleFormMessage({
//         type: "success",
//         text: `Generated schedule for ${partSchedules.length} main part(s).`,
//       });
//       setPartsSchedulePageMode("results");
//       if (scheduleMonth) {
//         await fetchPartsScheduleSnapshotList(
//           `/api/schedules/snapshots?month=${encodeURIComponent(scheduleMonth)}`,
//           { silent: true },
//         );
//         await fetchBomSnapshotList(
//           `/api/schedules/snapshots?month=${encodeURIComponent(scheduleMonth)}`,
//           { silent: true },
//         );
//       }
//       setMonitoringSnapshotMonth(scheduleMonth || monitoringSnapshotMonth);
//       await loadMonitoringOverview({ silent: true });
//       if (scheduleMonth) {
//         await searchMonitoringSnapshotsByMonth();
//       }
//     } catch (error) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: error.message || "Failed to generate main-parts schedule.",
//       });
//       setPartsScheduleStatusText("Failed to generate main-parts schedule.");
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function fetchPartsScheduleSnapshotList(url, options = {}) {
//     const { silent = false } = options;
//     setLoading(true);
//     if (!silent) {
//       setPartsScheduleFormMessage(emptyMessage);
//     }
//     try {
//       const { data: json } = await apiFetch(url);
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];
//       const list = Array.isArray(data.content) ? data.content : data;
//       const filteredList = (Array.isArray(list) ? list : []).filter(
//         isMainPartsScheduleSnapshot,
//       );
//       setPartsScheduleSnapshotResults(filteredList);
//       setPartsScheduleSelectedSnapshotId("");
//       if (!silent) {
//         setPartsScheduleFormMessage({
//           type: "success",
//           text: `Loaded ${filteredList.length} snapshot(s).`,
//         });
//         setPartsScheduleStatusText(`Found ${filteredList.length} snapshot(s).`);
//       }
//       return filteredList;
//     } catch (error) {
//       if (!silent) {
//         setPartsScheduleFormMessage({
//           type: "error",
//           text: "Network error while loading parts schedule snapshots.",
//         });
//       }
//       return [];
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function loadMonitoringOverview(options = {}) {
//     const { silent = false, snapshotId = null } = options;
//     setMonitoringLoading(true);
//     if (!silent) {
//       setMonitoringMessage(emptyMessage);
//     }
//     try {
//       const query = snapshotId
//         ? `?snapshotId=${encodeURIComponent(snapshotId)}`
//         : "";
//       const { data: json } = await apiFetch(`/api/monitoring${query}`);
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;
//       const normalized = data || {
//         snapshotId: null,
//         generatedDate: "",
//         generatedAt: "",
//         generatedFor: "",
//         totalRows: 0,
//         parts: [],
//         days: [],
//       };
//       setMonitoringData(normalized);
//       setMonitoringSelectedPartId((prev) => {
//         const stillValid = normalized.parts.some(
//           (part) => String(part.partId) === String(prev),
//         );
//         if (stillValid) return prev;
//         return normalized.parts[0] ? String(normalized.parts[0].partId) : "";
//       });
//       setMonitoringSelectedSnapshotId(
//         normalized.snapshotId ? String(normalized.snapshotId) : "",
//       );
//       if (!silent) {
//         setMonitoringMessage({
//           type: "success",
//           text: normalized.snapshotId
//             ? `Loaded monitoring snapshot #${normalized.snapshotId}.`
//             : "No monitoring schedule available yet.",
//         });
//       }
//     } catch (error) {
//       setMonitoringData({
//         snapshotId: null,
//         generatedDate: "",
//         generatedAt: "",
//         generatedFor: "",
//         totalRows: 0,
//         parts: [],
//         days: [],
//       });
//       if (!silent) {
//         setMonitoringMessage({
//           type: "error",
//           text:
//             error.message ||
//             "Generate a main-parts schedule first to use monitoring.",
//         });
//       }
//     } finally {
//       setMonitoringLoading(false);
//     }
//   }

//   async function searchMonitoringSnapshotsByMonth() {
//     if (!monitoringSnapshotMonth.trim()) {
//       setMonitoringMessage({
//         type: "error",
//         text: "Month is required (yyyy-MM).",
//       });
//       return;
//     }
//     setMonitoringLoading(true);
//     try {
//       const { data: json } = await apiFetch(
//         `/api/schedules/snapshots?month=${encodeURIComponent(
//           monitoringSnapshotMonth.trim(),
//         )}`,
//       );
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];
//       const list = Array.isArray(data.content) ? data.content : data;
//       const filteredList = (Array.isArray(list) ? list : []).filter(
//         isMainPartsScheduleSnapshot,
//       );
//       setMonitoringSnapshotResults(filteredList);
//       setMonitoringSelectedSnapshotId("");
//       setMonitoringSelectedPartId("");
//       setMonitoringData({
//         snapshotId: null,
//         generatedDate: "",
//         generatedAt: "",
//         generatedFor: "",
//         totalRows: 0,
//         parts: [],
//         days: [],
//       });
//       setMonitoringMessage({
//         type: "success",
//         text: `Loaded ${filteredList.length} monitoring schedule(s).`,
//       });
//     } catch (error) {
//       setMonitoringMessage({
//         type: "error",
//         text: error.message || "Failed to load monitoring schedules.",
//       });
//     } finally {
//       setMonitoringLoading(false);
//     }
//   }

//   async function loadMonitoringSnapshot(snapshotIdOverride) {
//     const snapshotId = snapshotIdOverride || monitoringSelectedSnapshotId;
//     if (!snapshotId) {
//       setMonitoringMessage({
//         type: "error",
//         text: "Select a monitoring schedule first.",
//       });
//       return;
//     }
//     await loadMonitoringOverview({ snapshotId });
//   }

//   async function updateMonitoringCompletedQty(
//     partId,
//     targetDate,
//     completedQty,
//   ) {
//     if (!monitoringData?.snapshotId) {
//       setMonitoringMessage({
//         type: "error",
//         text: "No monitoring snapshot is available yet.",
//       });
//       return;
//     }

//     const numeric = Number(completedQty);
//     if (!Number.isFinite(numeric) || numeric < 0) {
//       setMonitoringMessage({
//         type: "error",
//         text: "Completed qty must be 0 or greater.",
//       });
//       return;
//     }

//     setMonitoringLoading(true);
//     try {
//       const { data: json } = await apiFetch("/api/monitoring/progress", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           snapshotId: monitoringData.snapshotId,
//           partId,
//           targetDate,
//           completedQty: numeric,
//         }),
//       });
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;
//       setMonitoringData(data || monitoringData);
//       setMonitoringMessage({
//         type: "success",
//         text: "Completed quantity updated.",
//       });
//     } catch (error) {
//       setMonitoringMessage({
//         type: "error",
//         text: error.message || "Failed to update completed quantity.",
//       });
//     } finally {
//       setMonitoringLoading(false);
//     }
//   }

//   async function searchPartsScheduleSnapshotsByMonth() {
//     if (!partsScheduleSnapshotMonth.trim()) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Month is required (yyyy-MM).",
//       });
//       return;
//     }
//     await fetchPartsScheduleSnapshotList(
//       `/api/schedules/snapshots?month=${encodeURIComponent(partsScheduleSnapshotMonth.trim())}`,
//     );
//   }

//   async function searchPartsScheduleSnapshotsByGeneratedDate() {
//     if (!partsScheduleSnapshotGeneratedDate) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Generated date is required.",
//       });
//       return;
//     }
//     await fetchPartsScheduleSnapshotList(
//       `/api/schedules/snapshots?generatedDate=${encodeURIComponent(partsScheduleSnapshotGeneratedDate)}`,
//     );
//   }

//   async function searchPartsScheduleSnapshotsByTargetDate() {
//     if (!partsScheduleSnapshotTargetDate) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Target date is required.",
//       });
//       return;
//     }
//     await fetchPartsScheduleSnapshotList(
//       `/api/schedules/snapshots/by-target-date?date=${encodeURIComponent(partsScheduleSnapshotTargetDate)}`,
//     );
//   }

//   async function loadPartsScheduleSnapshot() {
//     if (!partsScheduleSelectedSnapshotId) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Select a snapshot first.",
//       });
//       return;
//     }

//     const selectedSummary = partsScheduleSnapshotResults.find(
//       (item) => String(item.id) === String(partsScheduleSelectedSnapshotId),
//     );

//     setLoading(true);
//     setPartsScheduleFormMessage(emptyMessage);
//     try {
//       const { status, data: json } = await apiFetch(
//         `/api/schedules/snapshots/${encodeURIComponent(partsScheduleSelectedSnapshotId)}`,
//       );
//       const detail =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;
//       const {
//         rows: restoredRows,
//         selectedIds: restoredIds,
//         qtyById: restoredQtyById,
//       } = summarizePartScheduleRows(detail?.scheduleRows);

//       setPartsScheduleRows(restoredRows);
//       setPartsScheduleSelectedPartIds(restoredIds);
//       setPartsScheduleQtyByPartId(restoredQtyById);
//       setPartsSchedulePageMode("results");
//       setPartsSchedulePrintTitle(
//         `Schedule - ${selectedSummary?.generatedFor || selectedSummary?.partNamesSummary || "Schedule"} - ${selectedSummary?.monthKey || "N/A"}`,
//       );
//       setPartsScheduleFormMessage({
//         type: "success",
//         text: "Snapshot loaded successfully.",
//       });
//       setPartsScheduleStatusText(
//         `Loaded snapshot ${detail?.id ?? partsScheduleSelectedSnapshotId} from ${detail?.generatedAt ?? "selected history"}.`,
//       );
//     } catch (error) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Network error while loading parts schedule snapshot.",
//       });
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function fetchBomSnapshotList(url, options = {}) {
//     const { silent = false } = options;
//     setLoading(true);
//     if (!silent) {
//       setBomFormMessage(emptyMessage);
//     }
//     try {
//       const { data: json } = await apiFetch(url);
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];
//       const list = Array.isArray(data.content) ? data.content : data;
//       const filteredList = (Array.isArray(list) ? list : []).filter(
//         isMainPartsScheduleSnapshot,
//       );
//       setBomSnapshotResults(filteredList);
//       setBomSelectedSnapshotId("");
//       setBomSelectedPartId("");
//       setBomGeneratedPartId(null);
//       if (!silent) {
//         setBomFormMessage({
//           type: "success",
//           text: `Loaded ${filteredList.length} snapshot(s).`,
//         });
//         setBomStatusText(
//           `Found ${filteredList.length} main-parts schedule snapshot(s).`,
//         );
//       }
//       return filteredList;
//     } catch (error) {
//       if (!silent) {
//         setBomFormMessage({
//           type: "error",
//           text: "Network error while loading BOM schedule history.",
//         });
//       }
//       return [];
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function searchBomSnapshotsByMonth() {
//     if (!bomSnapshotMonth.trim()) {
//       setBomFormMessage({
//         type: "error",
//         text: "Month is required (yyyy-MM).",
//       });
//       return;
//     }
//     await fetchBomSnapshotList(
//       `/api/schedules/snapshots?month=${encodeURIComponent(bomSnapshotMonth.trim())}`,
//     );
//   }

//   async function searchBomSnapshotsByGeneratedDate() {
//     if (!bomSnapshotGeneratedDate) {
//       setBomFormMessage({
//         type: "error",
//         text: "Generated date is required.",
//       });
//       return;
//     }
//     await fetchBomSnapshotList(
//       `/api/schedules/snapshots?generatedDate=${encodeURIComponent(bomSnapshotGeneratedDate)}`,
//     );
//   }

//   async function searchBomSnapshotsByTargetDate() {
//     if (!bomSnapshotTargetDate) {
//       setBomFormMessage({
//         type: "error",
//         text: "Target date is required.",
//       });
//       return;
//     }
//     await fetchBomSnapshotList(
//       `/api/schedules/snapshots/by-target-date?date=${encodeURIComponent(bomSnapshotTargetDate)}`,
//     );
//   }

//   async function loadBomSnapshot() {
//     if (!bomSelectedSnapshotId) {
//       setBomFormMessage({
//         type: "error",
//         text: "Select a schedule first.",
//       });
//       return;
//     }

//     const selectedSummary = bomSnapshotResults.find(
//       (item) => String(item.id) === String(bomSelectedSnapshotId),
//     );

//     setLoading(true);
//     setBomFormMessage(emptyMessage);
//     try {
//       const { status, data: json } = await apiFetch(
//         `/api/schedules/snapshots/${encodeURIComponent(bomSelectedSnapshotId)}`,
//       );
//       const detail =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;
//       const { rows } = summarizePartScheduleRows(detail?.scheduleRows);
//       setBomSelectedScheduleRows(rows);
//       setBomSelectedPartId("");
//       setBomGeneratedPartId(null);
//       setBomSelectedScheduleTitle(
//         `BOM Report - ${selectedSummary?.generatedFor || selectedSummary?.partNamesSummary || "Schedule"} - ${selectedSummary?.monthKey || "N/A"}`,
//       );
//       setBomFormMessage({
//         type: "success",
//         text: "BOM source schedule loaded successfully.",
//       });
//       setBomStatusText(
//         `Loaded schedule snapshot ${detail?.id ?? bomSelectedSnapshotId} for BOM generation.`,
//       );
//     } catch (error) {
//       setBomFormMessage({
//         type: "error",
//         text:
//           error.message || "Network error while loading BOM source schedule.",
//       });
//     } finally {
//       setLoading(false);
//     }
//   }

//   function generateBomForSelectedPart() {
//     if (!bomSelectedScheduleRows.length) {
//       setBomFormMessage({
//         type: "error",
//         text: "Load a schedule first.",
//       });
//       return;
//     }
//     if (!bomSelectedPartId) {
//       setBomFormMessage({
//         type: "error",
//         text: "Select a part first.",
//       });
//       return;
//     }
//     const numericPartId = Number(bomSelectedPartId);
//     const selectedPart = bomAvailableParts.find(
//       (part) => Number(part.id) === numericPartId,
//     );
//     setBomGeneratedPartId(numericPartId);
//     setBomFormMessage({
//       type: "success",
//       text: `Generated BOM for ${selectedPart?.name || `Part ${numericPartId}`}.`,
//     });
//     setBomStatusText(
//       `Showing BOM for ${selectedPart?.name || `Part ${numericPartId}`} from the selected schedule.`,
//     );
//   }

//   function generateSubpartSchedule() {
//     setScheduleFormContext("generateSubpart");
//     if (!subpartSchedulePartId.trim()) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Part ID is required for subpart schedule.",
//       });
//       setResponseText("Please enter subpart/root part id.");
//       return;
//     }
//     if (!subpartScheduleQty || Number(subpartScheduleQty) <= 0) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Qty must be greater than 0.",
//       });
//       return;
//     }
//     setSchedulePrintTitle(
//       `Schedule - Subparts of ${subpartSchedulePartId.trim()} - ${subpartScheduleStartDate ? subpartScheduleStartDate.slice(0, 7) : "N/A"}`,
//     );
//     setSchedulePageMode("results");
//     callApi(
//       `/api/schedules/subparts/${encodeURIComponent(subpartSchedulePartId.trim())}`,
//       {
//         method: "POST",
//         body: JSON.stringify({
//           qty: Number(subpartScheduleQty),
//           startDate: subpartScheduleStartDate,
//           workingDays: Number(subpartScheduleWorkingDays),
//         }),
//       },
//     );
//   }

//   function exportExcelToProjectFolder() {
//     setScheduleFormContext("export");
//     setSchedulePageMode("results");
//     callApi("/api/schedules/export");
//   }

//   async function searchSnapshotsByMonth(target = "schedules") {
//     if (target === "parts-schedule") {
//       setPartsScheduleFormMessage(emptyMessage);
//     }
//     setScheduleFormContext("snapshotSearch");
//     if (!snapshotMonth.trim()) {
//       const message = { type: "error", text: "Month is required (yyyy-MM)." };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//       } else {
//         setScheduleFormMessage(message);
//       }
//       return;
//     }
//     await fetchSnapshotList(
//       `/api/schedules/snapshots?month=${encodeURIComponent(snapshotMonth.trim())}`,
//       target,
//     );
//   }

//   async function searchSnapshotsByGeneratedDate(target = "schedules") {
//     if (target === "parts-schedule") {
//       setPartsScheduleFormMessage(emptyMessage);
//     }
//     setScheduleFormContext("snapshotSearch");
//     if (!snapshotGeneratedDate) {
//       const message = { type: "error", text: "Generated date is required." };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//       } else {
//         setScheduleFormMessage(message);
//       }
//       return;
//     }
//     await fetchSnapshotList(
//       `/api/schedules/snapshots?generatedDate=${encodeURIComponent(snapshotGeneratedDate)}`,
//       target,
//     );
//   }

//   async function searchSnapshotsByTargetDate(target = "schedules") {
//     if (target === "parts-schedule") {
//       setPartsScheduleFormMessage(emptyMessage);
//     }
//     setScheduleFormContext("snapshotSearch");
//     if (!snapshotTargetDate) {
//       const message = { type: "error", text: "Target date is required." };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//       } else {
//         setScheduleFormMessage(message);
//       }
//       return;
//     }
//     await fetchSnapshotList(
//       `/api/schedules/snapshots/by-target-date?date=${encodeURIComponent(snapshotTargetDate)}`,
//       target,
//     );
//   }

//   async function fetchSnapshotList(url, target = "schedules") {
//     setLoading(true);
//     setScheduleFormMessage({ type: "", text: "" });
//     if (target === "parts-schedule") {
//       setPartsScheduleFormMessage(emptyMessage);
//     }
//     try {
//       const { status, data: json } = await apiFetch(url);
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json || [];
//       const list = Array.isArray(data.content) ? data.content : data;
//       setSnapshotResults(Array.isArray(list) ? list : []);
//       setSelectedSnapshotId("");
//       const message = {
//         type: "success",
//         text: `Loaded ${Array.isArray(list) ? list.length : 0} snapshot(s).`,
//       };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//         setPartsScheduleStatusText(
//           `Found ${Array.isArray(list) ? list.length : 0} snapshot(s).`,
//         );
//       } else {
//         setScheduleFormMessage(message);
//         setScheduleStatusText(
//           `Found ${Array.isArray(list) ? list.length : 0} snapshot(s).`,
//         );
//       }
//       setResponseText(JSON.stringify({ status, data: list }, null, 2));
//     } catch (error) {
//       const message = {
//         type: "error",
//         text: "Network error while loading snapshots.",
//       };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//       } else {
//         setScheduleFormMessage(message);
//       }
//       setResponseText(`Snapshot search failed: ${error.message}`);
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function loadSelectedSnapshot(target = "schedules") {
//     setScheduleFormContext("snapshotLoad");
//     if (!selectedSnapshotId) {
//       const message = { type: "error", text: "Select a snapshot first." };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//       } else {
//         setScheduleFormMessage(message);
//       }
//       return;
//     }
//     const selectedSummary = snapshotResults.find(
//       (item) => String(item.id) === String(selectedSnapshotId),
//     );
//     setLoading(true);
//     setScheduleFormMessage({ type: "", text: "" });
//     if (target === "parts-schedule") {
//       setPartsScheduleFormMessage(emptyMessage);
//     }
//     try {
//       const { status, data: json } = await apiFetch(
//         `/api/schedules/snapshots/${encodeURIComponent(selectedSnapshotId)}`,
//       );

//       const detail =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;
//       const restoredRows = Array.isArray(detail?.scheduleRows)
//         ? detail.scheduleRows
//         : [];
//       const titleFor =
//         selectedSummary?.generatedFor ||
//         selectedSummary?.partNamesSummary ||
//         "Schedule";
//       const titleMonth = selectedSummary?.monthKey || "N/A";
//       const title = `Schedule - ${titleFor} - ${titleMonth}`;
//       const successMessage = {
//         type: "success",
//         text: "Snapshot loaded successfully.",
//       };
//       const statusText = `Loaded snapshot ${detail?.id ?? selectedSnapshotId} from ${detail?.generatedAt ?? "selected history"}.`;

//       if (target === "parts-schedule") {
//         setPartsScheduleRows(restoredRows);
//         setPartsSchedulePageMode("results");
//         setPartsSchedulePrintTitle(title);
//         setPartsScheduleFormMessage(successMessage);
//         setPartsScheduleStatusText(statusText);
//       } else {
//         setScheduleRows(restoredRows);
//         setSchedulePageMode("results");
//         setScheduleResultSource("snapshot");
//         setSchedulePrintTitle(title);
//         setScheduleFormMessage(successMessage);
//         setScheduleStatusText(statusText);
//       }
//       setResponseText(JSON.stringify({ status, data: detail }, null, 2));
//     } catch (error) {
//       const message = {
//         type: "error",
//         text: "Network error while loading snapshot.",
//       };
//       if (target === "parts-schedule") {
//         setPartsScheduleFormMessage(message);
//       } else {
//         setScheduleFormMessage(message);
//       }
//       setResponseText(`Snapshot load failed: ${error.message}`);
//     } finally {
//       setLoading(false);
//     }
//   }

//   function printGeneratedSchedule() {
//     if (printableSchedule.rows.length === 0) {
//       setScheduleFormMessage({
//         type: "error",
//         text: "Generate a schedule before printing.",
//       });
//       return;
//     }
//     document.body.classList.add("printing-schedule");
//     window.print();
//   }

//   function printPartsSchedule() {
//     if (printablePartsSchedule.rows.length === 0) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Generate a main-parts schedule before printing.",
//       });
//       return;
//     }
//     document.body.classList.add("printing-schedule");
//     window.print();
//   }

//   function printBomReport() {
//     if (!bomSummary.hasData) {
//       setPartsScheduleFormMessage({
//         type: "error",
//         text: "Generate a main-parts schedule with BOM data before printing.",
//       });
//       return;
//     }
//     document.body.classList.add("printing-schedule");
//     window.print();
//   }

//   async function loadAllParts() {
//     setPartsFormContext("searchParts");
//     setPartsPageMode("results");
//     setSearchText("");
//     if (!partsCompanyCodeFilter.trim()) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Select a company code before loading parts.",
//       });
//       return;
//     }
//     const filtered = partsCatalog.filter(
//       (part) =>
//         (part.companyCode || "").trim() === partsCompanyCodeFilter.trim(),
//     );
//     setAllParts(filtered);
//     setPartsTotalPages(1);
//     setPartsPage(0);
//     setPartsFormMessage({
//       type: "success",
//       text: `Loaded ${filtered.length} part(s) for ${partsCompanyCodeFilter.trim()}.`,
//     });
//     setPartResponseText(
//       JSON.stringify(
//         {
//           status: 200,
//           companyCode: partsCompanyCodeFilter.trim(),
//           count: filtered.length,
//         },
//         null,
//         2,
//       ),
//     );
//   }

//   async function runSearch() {
//     setPartsFormContext("searchParts");
//     const term = searchText.trim();
//     if (!term) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Enter a search value, or use Load All Parts.",
//       });
//       return;
//     }
//     setPartsPageMode("results");
//     if (searchBy === "name") {
//       await callPartsApi(
//         `/api/parts/search/name?name=${encodeURIComponent(term)}`,
//         0,
//         partsSize,
//       );
//       return;
//     }
//     if (searchBy === "thickness") {
//       const normalized = normalizeThicknessValue(term);
//       await callPartsApi(
//         `/api/parts/search?thickness=${encodeURIComponent(normalized)}`,
//         0,
//         partsSize,
//       );
//       return;
//     }
//     if (searchBy === "id") {
//       await callPartsApi(
//         `/api/parts/${encodeURIComponent(term)}`,
//         0,
//         partsSize,
//       );
//       return;
//     }
//     await callPartsApi("/api/parts", 0, partsSize);
//     const lowered = term.toLowerCase();
//     const filtered = allParts.filter((p) => {
//       return (
//         String(p.id).includes(term) ||
//         p.name.toLowerCase().includes(lowered) ||
//         (p.thickness || "").toLowerCase().includes(lowered)
//       );
//     });
//     setAllParts(filtered);
//     setPartsFormMessage({
//       type: "success",
//       text: `Filtered ${filtered.length} part(s).`,
//     });
//     setPartResponseText(
//       JSON.stringify({ status: 200, count: filtered.length }, null, 2),
//     );
//   }

//   async function submitNewPart() {
//     setPartsFormContext("addPart");
//     if (!newPartName.trim()) {
//       setPartsFormMessage({ type: "error", text: "Part name is required." });
//       setPartResponseText("Part name is required.");
//       return;
//     }
//     if (!newPartCompanyCode.trim()) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Company code is required for a new part.",
//       });
//       setPartResponseText("Company code is required for a new part.");
//       return;
//     }
//     const parsedSubparts = [];
//     for (const row of newPartSubparts) {
//       const hasAnyInput =
//         row.name.trim() || row.thickness.trim() || row.bomQty.trim();
//       if (!hasAnyInput) {
//         continue;
//       }
//       if (!row.name.trim()) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Each subpart row must have a name.",
//         });
//         return;
//       }
//       const parsedBomQty = parseOptionalPositiveNumber(row.bomQty);
//       if (Number.isNaN(parsedBomQty)) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Subpart BOM Qty must be greater than 0.",
//         });
//         return;
//       }
//       parsedSubparts.push({
//         name: row.name.trim(),
//         thickness: normalizeThicknessValue(row.thickness),
//         bomQty: parsedBomQty,
//       });
//     }
//     if (newPartDesignFile) {
//       if (!isAllowedDesignFileName(newPartDesignFile.name)) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Part design must be .DWG, .DXF or .PDF.",
//         });
//         return;
//       }
//     }

//     const created = await createPart(
//       {
//         name: newPartName.trim(),
//         companyCode: newPartCompanyCode.trim().toUpperCase(),
//         thickness: normalizeThicknessValue(newPartThickness),
//         subparts: parsedSubparts,
//       },
//       newPartParentId.trim(),
//     );
//     if (created) {
//       setNewPartName("");
//       setNewPartCompanyCode("BE");
//       setNewPartThickness("");
//       setNewPartSubparts([createEmptySubpartRow()]);
//     }
//     if (created && created.id && newPartDesignFile) {
//       try {
//         await uploadDesignForPart(created.id, newPartDesignFile);
//         setPartsFormMessage({
//           type: "success",
//           text: "Part and CAD design uploaded successfully.",
//         });
//         setNewPartDesignFile(null);
//         await callPartsApi("/api/parts", partsPage, partsSize);
//         await refreshPartsCatalog();
//       } catch (error) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Part created, but CAD upload failed.",
//         });
//         setPartResponseText(
//           `Part created. Design upload failed: ${error.message}`,
//         );
//       }
//     }
//   }

//   function addNewPartSubpartRow() {
//     setNewPartSubparts((prev) => [...prev, createEmptySubpartRow()]);
//   }

//   function updateNewPartSubpartRow(index, field, value) {
//     setNewPartSubparts((prev) =>
//       prev.map((row, i) =>
//         i === index
//           ? {
//               ...row,
//               [field]: value,
//             }
//           : row,
//       ),
//     );
//   }

//   function removeNewPartSubpartRow(index) {
//     setNewPartSubparts((prev) => {
//       if (prev.length <= 1) {
//         return [createEmptySubpartRow()];
//       }
//       return prev.filter((_, i) => i !== index);
//     });
//   }

//   async function submitNewSubpart() {
//     setPartsFormContext("addSubpart");
//     const parentInput = newSubpartParentInput.trim();
//     if (!parentInput || !newSubpartName.trim()) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Provide parent (ID or name) and subpart name.",
//       });
//       setPartResponseText("Provide parent (ID or name) and subpart name.");
//       return;
//     }

//     let resolvedParentId = "";
//     if (/^\d+$/u.test(parentInput)) {
//       resolvedParentId = parentInput;
//     } else {
//       const matches = partsCatalog.filter(
//         (p) =>
//           (p.name || "").trim().toLowerCase() === parentInput.toLowerCase(),
//       );
//       if (matches.length === 0) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Parent not found. Enter a valid ID or exact name.",
//         });
//         return;
//       }
//       if (matches.length > 1) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Parent name is not unique. Please enter parent ID.",
//         });
//         return;
//       }
//       resolvedParentId = String(matches[0].id);
//     }

//     if (newSubpartDesignFile) {
//       if (!isAllowedDesignFileName(newSubpartDesignFile.name)) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Subpart design must be .DWG, .DXF or .PDF.",
//         });
//         return;
//       }
//     }

//     const parsedBomQty = parseOptionalPositiveNumber(newSubpartBomQty);
//     if (Number.isNaN(parsedBomQty)) {
//       setPartsFormMessage({
//         type: "error",
//         text: "BOM Qty must be greater than 0.",
//       });
//       return;
//     }

//     const created = await createPart(
//       {
//         name: newSubpartName.trim(),
//         thickness: normalizeThicknessValue(newSubpartThickness),
//         bomQty: parsedBomQty,
//         subparts: [],
//       },
//       resolvedParentId,
//     );
//     if (created && created.id && newSubpartDesignFile) {
//       try {
//         await uploadDesignForPart(created.id, newSubpartDesignFile);
//         setPartsFormMessage({
//           type: "success",
//           text: "Subpart and CAD design uploaded successfully.",
//         });
//         setNewSubpartDesignFile(null);
//         await callPartsApi("/api/parts", partsPage, partsSize);
//         await refreshPartsCatalog();
//       } catch (error) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Subpart created, but CAD upload failed.",
//         });
//         setPartResponseText(
//           `Subpart created. Design upload failed: ${error.message}`,
//         );
//       }
//     }
//   }

//   async function deletePart(partIdToDelete) {
//     setPartsFormContext("partsTable");
//     if (
//       !window.confirm(
//         `Delete part ID ${partIdToDelete}? This will also remove its subparts.`,
//       )
//     ) {
//       return;
//     }
//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       const {
//         status,
//         text,
//         data: json,
//       } = await apiFetch(`/api/parts/${partIdToDelete}`, {
//         method: "DELETE",
//       });
//       setPartsFormMessage({
//         type: "success",
//         text: json?.message || `Part ${partIdToDelete} deleted.`,
//       });
//       setPartResponseText(
//         `status: ${status}\n${json?.message || text || "Deleted"}`,
//       );
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//     } catch (error) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Network error while deleting part.",
//       });
//       setPartResponseText(`Delete failed: ${error.message}`);
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   function startEditPart(part) {
//     setEditingPart(part);
//     setEditName(part.name || "");
//     setEditCompanyCode(part.companyCode || "BE");
//     setEditThickness(part.thickness || "");
//     setEditBomQty(part.bomQty != null ? String(part.bomQty) : "");
//     setEditParentId(part.parentId != null ? String(part.parentId) : "");
//     setEditDesignFile(null);
//   }

//   function cancelEditPart() {
//     setEditingPart(null);
//     setEditName("");
//     setEditCompanyCode("BE");
//     setEditThickness("");
//     setEditBomQty("");
//     setEditParentId("");
//     setEditDesignFile(null);
//   }

//   async function saveEditPart() {
//     setPartsFormContext("partsTable");
//     if (!editingPart) {
//       return;
//     }
//     if (!editName.trim()) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Part name is required for edit.",
//       });
//       return;
//     }
//     if (editingPart.parentId == null && !editCompanyCode.trim()) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Company code is required for a root part.",
//       });
//       return;
//     }
//     if (editDesignFile) {
//       if (!isAllowedDesignFileName(editDesignFile.name)) {
//         setPartsFormMessage({
//           type: "error",
//           text: "Replacement design must be .DWG, .DXF or .PDF.",
//         });
//         return;
//       }
//     }

//     const parsedBomQty = parseOptionalPositiveNumber(editBomQty);
//     if (Number.isNaN(parsedBomQty)) {
//       setPartsFormMessage({
//         type: "error",
//         text: "BOM Qty must be greater than 0.",
//       });
//       return;
//     }

//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       const payload = {
//         id: editingPart.id,
//         name: editName.trim(),
//         companyCode:
//           editingPart.parentId == null
//             ? editCompanyCode.trim().toUpperCase()
//             : editingPart.companyCode,
//         thickness: normalizeThicknessValue(editThickness),
//         bomQty: parsedBomQty,
//         parentId: editParentId.trim() ? Number(editParentId.trim()) : null,
//         subparts: [],
//       };
//       const {
//         status,
//         text: updateText,
//         data: json,
//       } = await apiFetch(`/api/parts/${editingPart.id}`, {
//         method: "PUT",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify(payload),
//       });

//       if (editDesignFile) {
//         await uploadDesignForPart(editingPart.id, editDesignFile);
//       }

//       setPartsFormMessage({
//         type: "success",
//         text: json?.message || "Part updated successfully.",
//       });
//       setPartResponseText(`status: ${status}\n${updateText}`);
//       cancelEditPart();
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//     } catch (error) {
//       setPartsFormMessage({ type: "error", text: "Failed to update part." });
//       setPartResponseText(`Part update failed: ${error.message}`);
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   async function deleteDesignForPart(partIdToDeleteDesign) {
//     setPartsFormContext("partsTable");
//     if (
//       !window.confirm(`Delete CAD design for part ID ${partIdToDeleteDesign}?`)
//     ) {
//       return;
//     }
//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       const {
//         status,
//         text,
//         data: json,
//       } = await apiFetch(`/api/parts/${partIdToDeleteDesign}/design`, {
//         method: "DELETE",
//       });
//       setPartsFormMessage({
//         type: "success",
//         text: json?.message || "Design deleted successfully.",
//       });
//       setPartResponseText(`status: ${status}\n${text}`);
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//     } catch (error) {
//       setPartsFormMessage({ type: "error", text: "Failed to delete design." });
//       setPartResponseText(`Delete design failed: ${error.message}`);
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   async function uploadDesignFile() {
//     setPartsFormContext("attachDesign");
//     if (!designPartId.trim()) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Select part ID for design upload.",
//       });
//       return;
//     }
//     if (!designFile) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Choose a .DWG, .DXF or .PDF file.",
//       });
//       return;
//     }

//     if (!isAllowedDesignFileName(designFile.name)) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Only .DWG, .DXF or .PDF files are allowed.",
//       });
//       return;
//     }

//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       const formData = new FormData();
//       formData.append("file", designFile);

//       const {
//         status,
//         text,
//         data: json,
//       } = await apiFetch(
//         `/api/parts/${encodeURIComponent(designPartId.trim())}/design`,
//         {
//           method: "POST",
//           body: formData,
//         },
//       );
//       setPartResponseText(`status: ${status}\n${text}`);
//       setPartsFormMessage({
//         type: "success",
//         text: json?.message || "Design uploaded successfully.",
//       });
//       setDesignFile(null);
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//     } catch (error) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Network error while uploading design file.",
//       });
//       setPartResponseText(`Design upload failed: ${error.message}`);
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   async function uploadDesignForPart(partIdToUpload, file) {
//     const formData = new FormData();
//     formData.append("file", file);
//     await apiFetch(`/api/parts/${encodeURIComponent(partIdToUpload)}/design`, {
//       method: "POST",
//       body: formData,
//     });
//   }

//   function startInlineDesignUpload(partIdToUpload) {
//     setInlineDesignPartId(partIdToUpload);
//     setInlineDesignFile(null);
//   }

//   function cancelInlineDesignUpload() {
//     setInlineDesignPartId(null);
//     setInlineDesignFile(null);
//   }

//   async function submitInlineDesignUpload(partIdToUpload) {
//     setPartsFormContext("partsTable");
//     if (!inlineDesignFile) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Choose a .DWG, .DXF or .PDF file.",
//       });
//       return;
//     }
//     if (!isAllowedDesignFileName(inlineDesignFile.name)) {
//       setPartsFormMessage({
//         type: "error",
//         text: "Only .DWG, .DXF or .PDF files are allowed.",
//       });
//       return;
//     }

//     setPartsLoading(true);
//     setPartsFormMessage({ type: "", text: "" });
//     try {
//       await uploadDesignForPart(partIdToUpload, inlineDesignFile);
//       setPartsFormMessage({
//         type: "success",
//         text: "Design uploaded successfully.",
//       });
//       cancelInlineDesignUpload();
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//     } catch (error) {
//       setPartsFormMessage({ type: "error", text: "Design upload failed." });
//       setPartResponseText(`Design upload failed: ${error.message}`);
//     } finally {
//       setPartsLoading(false);
//     }
//   }

//   function openDesign(partIdToOpen, download = false) {
//     const url = apiUrl(
//       `/api/parts/${partIdToOpen}/design?download=${download ? "true" : "false"}`,
//     );
//     window.open(url, "_blank", "noopener,noreferrer");
//   }

//   async function openPreview(part, context = "parts") {
//     const hasDesign = Boolean(part?.hasDesign);
//     const url = apiUrl(`/api/parts/${part.id}/design?download=false`);
//     const fileName = part.designOriginalName || `part-${part.id}-design`;
//     const lowerFileName = fileName.toLowerCase();
//     const isDwg = lowerFileName.endsWith(".dwg");
//     const isPdf = lowerFileName.endsWith(".pdf");
//     setPreviewPart(part);
//     setPreviewContext(context);
//     setPreviewFileName(fileName);
//     setPreviewIsDwg(hasDesign ? isDwg : false);
//     setPreviewDxf(null);
//     setPreviewError("");
//     setPreviewUploadFile(null);
//     setPreviewLoading(hasDesign);
//     setPreviewOpen(true);

//     if (!hasDesign) {
//       setPreviewError("No design is attached yet. Upload one here.");
//       return;
//     }

//     if (isDwg) {
//       setPreviewLoading(false);
//       setPreviewError(
//         "DWG cannot be rendered directly in browser with current stack. Convert to DXF for in-app preview.",
//       );
//       return;
//     }

//     if (isPdf) {
//       setPreviewLoading(false);
//       setPreviewError(
//         "PDF preview in this canvas is not supported. Use Download to open the PDF.",
//       );
//       return;
//     }

//     try {
//       const res = await fetch(url);
//       if (!res.ok) {
//         const text = await res.text();
//         throw new Error(
//           text || `Failed to load CAD file (status ${res.status}).`,
//         );
//       }
//       const dxfText = await res.text();
//       if (!dxfText || !dxfText.trim()) {
//         throw new Error("CAD file is empty.");
//       }
//       const parser = new DxfParser();
//       const parsed = parser.parseSync(dxfText);
//       setPreviewDxf(parsed);
//     } catch (error) {
//       setPreviewError(error.message || "Failed to preview CAD file.");
//     } finally {
//       setPreviewLoading(false);
//     }
//   }

//   async function refreshAfterDesignChange(context = "parts") {
//     await callPartsApi("/api/parts", partsPage, partsSize);
//     await refreshPartsCatalog();
//     if (context === "subparts" && subpartsViewerRootId) {
//       await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
//     }
//   }

//   async function handlePreviewDesignUpload() {
//     if (!previewPart?.id) {
//       return;
//     }
//     if (!previewUploadFile) {
//       setPreviewError("Choose a .DWG, .DXF or .PDF file.");
//       return;
//     }
//     if (!isAllowedDesignFileName(previewUploadFile.name)) {
//       setPreviewError("Only .DWG, .DXF or .PDF files are allowed.");
//       return;
//     }

//     setPreviewLoading(true);
//     setPreviewError("");
//     try {
//       await uploadDesignForPart(previewPart.id, previewUploadFile);
//       await refreshAfterDesignChange(previewContext);
//       const refreshedPart =
//         previewContext === "subparts" && subpartsViewerRootId
//           ? subpartsViewerRows.find((row) => row.id === previewPart.id) ||
//             previewPart
//           : displayedParts.find((row) => row.id === previewPart.id) ||
//             previewPart;
//       await openPreview(
//         {
//           ...refreshedPart,
//           hasDesign: true,
//           designOriginalName:
//             previewUploadFile.name ||
//             refreshedPart.designOriginalName ||
//             previewFileName,
//         },
//         previewContext,
//       );
//     } catch (error) {
//       setPreviewLoading(false);
//       setPreviewError(error.message || "Design upload failed.");
//     }
//   }

//   async function handlePreviewDesignDelete() {
//     if (!previewPart?.id) {
//       return;
//     }
//     if (!window.confirm(`Delete CAD design for part ID ${previewPart.id}?`)) {
//       return;
//     }

//     setPreviewLoading(true);
//     setPreviewError("");
//     try {
//       await apiFetch(`/api/parts/${previewPart.id}/design`, {
//         method: "DELETE",
//       });
//       await refreshAfterDesignChange(previewContext);
//       setPreviewPart((current) =>
//         current
//           ? { ...current, hasDesign: false, designOriginalName: "" }
//           : current,
//       );
//       setPreviewFileName(`part-${previewPart.id}-design`);
//       setPreviewIsDwg(false);
//       setPreviewDxf(null);
//       setPreviewUploadFile(null);
//       setPreviewError("No design is attached yet. Upload one here.");
//     } catch (error) {
//       setPreviewError(error.message || "Failed to delete design.");
//     } finally {
//       setPreviewLoading(false);
//     }
//   }

//   async function loadSubpartsViewer(partId, partName = "") {
//     setSubpartsViewerRootId(partId);
//     setSubpartsViewerTitle(partName || `Part ${partId ?? ""}`);
//     setSubpartsViewerRows([]);
//     setSubpartsViewerError("");
//     setSubpartsViewerLoading(true);

//     try {
//       const { data: json } = await apiFetch(
//         `/api/parts/${encodeURIComponent(partId)}`,
//       );
//       const data =
//         json?.status === "success" && json.data !== undefined
//           ? json.data
//           : json;
//       const rows = flattenParts(data?.subparts || []);
//       setSubpartsViewerRows(rows);
//       if (rows.length === 0) {
//         setSubpartsViewerError("No associated subparts found for this part.");
//       }
//     } catch (error) {
//       setSubpartsViewerError(
//         error.message || "Failed to load associated subparts.",
//       );
//     } finally {
//       setSubpartsViewerLoading(false);
//     }
//   }

//   async function openSubpartsViewer(part) {
//     setSubpartsViewerOpen(true);
//     setSubpartsEditingId(null);
//     setSubpartsEditName("");
//     setSubpartsEditThickness("");
//     setSubpartsEditBomQty("");
//     setSubpartsEditParentId("");
//     await loadSubpartsViewer(part?.id, part?.name);
//   }

//   function startSubpartEdit(part) {
//     setSubpartsEditingId(part.id);
//     setSubpartsEditName(part.name || "");
//     setSubpartsEditThickness(part.thickness || "");
//     setSubpartsEditBomQty(
//       part.bomQty == null || part.bomQty === "" ? "" : String(part.bomQty),
//     );
//     setSubpartsEditParentId(
//       part.parentId == null || part.parentId === ""
//         ? ""
//         : String(part.parentId),
//     );
//     setSubpartsViewerError("");
//   }

//   function cancelSubpartEdit() {
//     setSubpartsEditingId(null);
//     setSubpartsEditName("");
//     setSubpartsEditThickness("");
//     setSubpartsEditBomQty("");
//     setSubpartsEditParentId("");
//   }

//   async function saveSubpartEdit() {
//     if (!subpartsEditingId) {
//       return;
//     }
//     if (!subpartsEditName.trim()) {
//       setSubpartsViewerError("Subpart name is required.");
//       return;
//     }

//     const parsedBomQty = parseOptionalPositiveNumber(subpartsEditBomQty);
//     if (Number.isNaN(parsedBomQty)) {
//       setSubpartsViewerError("BOM Qty must be greater than 0.");
//       return;
//     }

//     setSubpartsViewerLoading(true);
//     setSubpartsViewerError("");
//     try {
//       await apiFetch(`/api/parts/${subpartsEditingId}`, {
//         method: "PUT",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({
//           id: subpartsEditingId,
//           name: subpartsEditName.trim(),
//           thickness: normalizeThicknessValue(subpartsEditThickness),
//           bomQty: parsedBomQty,
//           parentId: subpartsEditParentId.trim()
//             ? Number(subpartsEditParentId.trim())
//             : null,
//           subparts: [],
//         }),
//       });
//       cancelSubpartEdit();
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//       if (subpartsViewerRootId) {
//         await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
//       }
//     } catch (error) {
//       setSubpartsViewerError(error.message || "Failed to update subpart.");
//     } finally {
//       setSubpartsViewerLoading(false);
//     }
//   }

//   function startSubpartDesignUpload(partId) {
//     setSubpartsDesignPartId(partId);
//     setSubpartsDesignFile(null);
//     setSubpartsViewerError("");
//   }

//   function cancelSubpartDesignUpload() {
//     setSubpartsDesignPartId(null);
//     setSubpartsDesignFile(null);
//   }

//   async function submitSubpartDesignUpload(partId) {
//     if (!subpartsDesignFile) {
//       setSubpartsViewerError("Choose a .DWG, .DXF or .PDF file.");
//       return;
//     }
//     if (!isAllowedDesignFileName(subpartsDesignFile.name)) {
//       setSubpartsViewerError("Only .DWG, .DXF or .PDF files are allowed.");
//       return;
//     }

//     setSubpartsViewerLoading(true);
//     setSubpartsViewerError("");
//     try {
//       await uploadDesignForPart(partId, subpartsDesignFile);
//       cancelSubpartDesignUpload();
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//       if (subpartsViewerRootId) {
//         await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
//       }
//     } catch (error) {
//       setSubpartsViewerError(error.message || "Design upload failed.");
//     } finally {
//       setSubpartsViewerLoading(false);
//     }
//   }

//   async function deleteSubpartDesign(partId) {
//     if (!window.confirm(`Delete CAD design for subpart ID ${partId}?`)) {
//       return;
//     }
//     setSubpartsViewerLoading(true);
//     setSubpartsViewerError("");
//     try {
//       await apiFetch(`/api/parts/${partId}/design`, {
//         method: "DELETE",
//       });
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//       if (subpartsViewerRootId) {
//         await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
//       }
//     } catch (error) {
//       setSubpartsViewerError(error.message || "Failed to delete design.");
//     } finally {
//       setSubpartsViewerLoading(false);
//     }
//   }

//   async function deleteSubpart(partId) {
//     if (!window.confirm(`Delete subpart ID ${partId}?`)) {
//       return;
//     }
//     setSubpartsViewerLoading(true);
//     setSubpartsViewerError("");
//     try {
//       await apiFetch(`/api/parts/${partId}`, {
//         method: "DELETE",
//       });
//       cancelSubpartEdit();
//       cancelSubpartDesignUpload();
//       await callPartsApi("/api/parts", partsPage, partsSize);
//       await refreshPartsCatalog();
//       if (subpartsViewerRootId) {
//         await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
//       }
//     } catch (error) {
//       setSubpartsViewerError(error.message || "Failed to delete subpart.");
//     } finally {
//       setSubpartsViewerLoading(false);
//     }
//   }

//   function closePreview() {
//     setPreviewOpen(false);
//     setPreviewPart(null);
//     setPreviewContext("parts");
//     setPreviewFileName("");
//     setPreviewIsDwg(false);
//     setPreviewLoading(false);
//     setPreviewError("");
//     setPreviewDxf(null);
//     setPreviewUploadFile(null);
//   }

//   function closeSubpartsViewer() {
//     setSubpartsViewerOpen(false);
//     setSubpartsViewerRootId(null);
//     setSubpartsViewerTitle("");
//     setSubpartsViewerRows([]);
//     setSubpartsViewerLoading(false);
//     setSubpartsViewerError("");
//     cancelSubpartEdit();
//     cancelSubpartDesignUpload();
//   }

//   useEffect(() => {
//     if (
//       !previewOpen ||
//       previewIsDwg ||
//       !previewDxf ||
//       !previewCanvasRef.current
//     ) {
//       return;
//     }

//     const host = previewCanvasRef.current;
//     host.innerHTML = "";

//     const width = Math.max(360, host.clientWidth || 900);
//     const height = Math.max(360, host.clientHeight || 620);

//     try {
//       previewViewerRef.current = new Viewer(previewDxf, host, width, height);
//     } catch (error) {
//       setPreviewError(error.message || "Unable to render DXF preview.");
//     }

//     return () => {
//       host.innerHTML = "";
//       previewViewerRef.current = null;
//     };
//   }, [previewOpen, previewIsDwg, previewDxf]);

//   useEffect(() => {
//     if (!previewOpen || previewIsDwg) {
//       return;
//     }
//     const onResize = () => {
//       if (
//         !previewCanvasRef.current ||
//         !previewViewerRef.current ||
//         typeof previewViewerRef.current.resize !== "function"
//       ) {
//         return;
//       }
//       const host = previewCanvasRef.current;
//       const width = Math.max(360, host.clientWidth || 900);
//       const height = Math.max(360, host.clientHeight || 620);
//       previewViewerRef.current.resize(width, height);
//       if (typeof previewViewerRef.current.render === "function") {
//         previewViewerRef.current.render();
//       }
//     };
//     window.addEventListener("resize", onResize);
//     return () => {
//       window.removeEventListener("resize", onResize);
//     };
//   }, [previewOpen, previewIsDwg]);

//   const displayedParts = useMemo(() => {
//     const list = [...allParts];
//     if (thicknessSort === "asc") {
//       list.sort((a, b) =>
//         (a.thickness || "").localeCompare(b.thickness || "", undefined, {
//           sensitivity: "base",
//         }),
//       );
//     } else if (thicknessSort === "desc") {
//       list.sort((a, b) =>
//         (b.thickness || "").localeCompare(a.thickness || "", undefined, {
//           sensitivity: "base",
//         }),
//       );
//     }
//     return list;
//   }, [allParts, thicknessSort]);

//   useEffect(() => {
//     refreshPartsCatalog();
//     loadMonitoringOverview({ silent: true });
//     searchMonitoringSnapshotsByMonth();
//   }, []);

//   useEffect(() => {
//     if (!monitoringSelectedSnapshotId) {
//       setMonitoringSelectedPartId("");
//       return;
//     }
//     if (
//       String(monitoringData?.snapshotId || "") ===
//       String(monitoringSelectedSnapshotId)
//     ) {
//       return;
//     }
//     setMonitoringSelectedPartId("");
//     setMonitoringData({
//       snapshotId: null,
//       generatedDate: "",
//       generatedAt: "",
//       generatedFor: "",
//       totalRows: 0,
//       parts: [],
//       days: [],
//     });
//     loadMonitoringOverview({
//       snapshotId: monitoringSelectedSnapshotId,
//       silent: true,
//     });
//   }, [monitoringSelectedSnapshotId]);

//   useEffect(() => {
//     const validIds = new Set(rootParts.map((part) => Number(part.id)));
//     setPartsScheduleSelectedPartIds((prev) =>
//       prev.filter((id) => validIds.has(Number(id))),
//     );
//     setPartsScheduleQtyByPartId((prev) => {
//       const next = {};
//       for (const [key, value] of Object.entries(prev)) {
//         if (validIds.has(Number(key))) {
//           next[key] = value;
//         }
//       }
//       return next;
//     });
//   }, [rootParts]);

//   useEffect(() => {
//     const path = location.pathname.replace(/\/+$/u, "") || "/";
//     if (path === "/") {
//       navigate("/monitoring", { replace: true });
//       return;
//     }
//     const isKnownRoute =
//       /(^|\/)monitoring(?:\/|$)/u.test(path) ||
//       /(^|\/)parts(?:\/|$)/u.test(path) ||
//       /(^|\/)parts-schedule(?:\/|$)/u.test(path) ||
//       /(^|\/)bom(?:\/|$)/u.test(path);
//     if (!isKnownRoute) {
//       navigate("/monitoring", { replace: true });
//     }
//   }, [location.pathname, navigate]);

//   function goToTab(tab) {
//     const pathByTab = {
//       monitoring: "/monitoring",
//       "parts-schedule": "/parts-schedule",
//       bom: "/bom",
//       parts: "/parts",
//     };
//     navigate(pathByTab[tab] || "/monitoring");
//   }

//   return (
//     <div className="page">
//       <header className="hero">
//         <h1>Planner Dashboard</h1>
//         <p>
//           Production Planner Dashboard for schedules, parts, and CAD design
//           management.
//         </p>
//         <div className="statRow">
//           <span className="statPill">Parts: {partsCatalog.length}</span>
//           <span className="statPill">
//             Main Parts Schedule Rows: {partsScheduleRows.length}
//           </span>
//           <span className="statPill">
//             Thickness Options: {availableThicknesses.length}
//           </span>
//         </div>
//       </header>

//       <section className="tabs">
//         <button
//           className={activeTab === "monitoring" ? "tab active" : "tab"}
//           onClick={() => goToTab("monitoring")}
//         >
//           Monitoring
//         </button>
//         <button
//           className={activeTab === "parts-schedule" ? "tab active" : "tab"}
//           onClick={() => goToTab("parts-schedule")}
//         >
//           Parts Schedule
//         </button>
//         <button
//           className={activeTab === "bom" ? "tab active" : "tab"}
//           onClick={() => goToTab("bom")}
//         >
//           BOM
//         </button>
//         <button
//           className={activeTab === "parts" ? "tab active" : "tab"}
//           onClick={() => goToTab("parts")}
//         >
//           Parts
//         </button>
//       </section>

//       <MonitoringSection
//         activeTab={activeTab}
//         loading={monitoringLoading}
//         message={monitoringMessage}
//         monitoringData={monitoringData}
//         snapshotMonth={monitoringSnapshotMonth}
//         setSnapshotMonth={setMonitoringSnapshotMonth}
//         monthOptions={monitoringMonthOptions}
//         snapshotResults={monitoringSnapshotResults}
//         selectedSnapshotId={monitoringSelectedSnapshotId}
//         setSelectedSnapshotId={setMonitoringSelectedSnapshotId}
//         searchSnapshotsByMonth={searchMonitoringSnapshotsByMonth}
//         loadSelectedSnapshot={loadMonitoringSnapshot}
//         selectedPartId={monitoringSelectedPartId}
//         setSelectedPartId={setMonitoringSelectedPartId}
//         updateCompletedQty={updateMonitoringCompletedQty}
//         refreshMonitoring={() =>
//           loadMonitoringOverview({
//             snapshotId: monitoringSelectedSnapshotId || null,
//           })
//         }
//       />

//       <PartsScheduleSection
//         activeTab={activeTab}
//         loading={loading}
//         formMessage={partsScheduleFormMessage}
//         pageMode={partsSchedulePageMode}
//         setPageMode={setPartsSchedulePageMode}
//         statusText={partsScheduleStatusText}
//         parentParts={rootParts}
//         partsById={partsById}
//         selectedPartIds={partsScheduleSelectedPartIds}
//         setSelectedPartIds={setPartsScheduleSelectedPartIds}
//         qtyByPartId={partsScheduleQtyByPartId}
//         setQtyByPartId={setPartsScheduleQtyByPartId}
//         startDate={partsScheduleStartDate}
//         setStartDate={setPartsScheduleStartDate}
//         workingDays={partsScheduleWorkingDays}
//         setWorkingDays={setPartsScheduleWorkingDays}
//         generatePartsSchedule={generatePartsSchedule}
//         printableSchedule={printablePartsSchedule}
//         formatSchedulePrintQty={formatSchedulePrintQty}
//         printPartsSchedule={printPartsSchedule}
//         printTitle={partsSchedulePrintTitle}
//         snapshotMonth={partsScheduleSnapshotMonth}
//         setSnapshotMonth={setPartsScheduleSnapshotMonth}
//         snapshotGeneratedDate={partsScheduleSnapshotGeneratedDate}
//         setSnapshotGeneratedDate={setPartsScheduleSnapshotGeneratedDate}
//         snapshotTargetDate={partsScheduleSnapshotTargetDate}
//         setSnapshotTargetDate={setPartsScheduleSnapshotTargetDate}
//         snapshotResults={partsScheduleSnapshotResults}
//         selectedSnapshotId={partsScheduleSelectedSnapshotId}
//         setSelectedSnapshotId={setPartsScheduleSelectedSnapshotId}
//         searchSnapshotsByMonth={searchPartsScheduleSnapshotsByMonth}
//         searchSnapshotsByGeneratedDate={
//           searchPartsScheduleSnapshotsByGeneratedDate
//         }
//         searchSnapshotsByTargetDate={searchPartsScheduleSnapshotsByTargetDate}
//         loadSelectedSnapshot={loadPartsScheduleSnapshot}
//       />

//       <BomSection
//         activeTab={activeTab}
//         loading={loading}
//         formMessage={bomFormMessage}
//         snapshotMonth={bomSnapshotMonth}
//         setSnapshotMonth={setBomSnapshotMonth}
//         snapshotGeneratedDate={bomSnapshotGeneratedDate}
//         setSnapshotGeneratedDate={setBomSnapshotGeneratedDate}
//         snapshotResults={bomSnapshotResults}
//         selectedSnapshotId={bomSelectedSnapshotId}
//         setSelectedSnapshotId={setBomSelectedSnapshotId}
//         searchSnapshotsByMonth={searchBomSnapshotsByMonth}
//         searchSnapshotsByGeneratedDate={searchBomSnapshotsByGeneratedDate}
//         loadSelectedSnapshot={loadBomSnapshot}
//         availableParts={bomAvailableParts}
//         selectedPartId={bomSelectedPartId}
//         setSelectedPartId={setBomSelectedPartId}
//         generateBom={generateBomForSelectedPart}
//         hasGeneratedBom={bomGeneratedPartId != null}
//         selectedScheduleTitle={bomSelectedScheduleTitle}
//         parentGroups={bomSummary.parentGroups}
//         overallItems={bomSummary.overallItems}
//         hasData={bomSummary.hasData}
//         formatQty={formatSchedulePrintQty}
//         printBomReport={printBomReport}
//         printTitle={bomSelectedScheduleTitle || "BOM Report"}
//       />

//       <PartsSection
//         activeTab={activeTab}
//         partsFormMessage={partsFormMessage}
//         partsFormContext={partsFormContext}
//         partsPageMode={partsPageMode}
//         setPartsPageMode={setPartsPageMode}
//         loadAllParts={loadAllParts}
//         partsLoading={partsLoading}
//         displayedParts={displayedParts}
//         editingPart={editingPart}
//         editName={editName}
//         setEditName={setEditName}
//         editCompanyCode={editCompanyCode}
//         setEditCompanyCode={setEditCompanyCode}
//         editThickness={editThickness}
//         setEditThickness={setEditThickness}
//         editBomQty={editBomQty}
//         setEditBomQty={setEditBomQty}
//         editParentId={editParentId}
//         setEditParentId={setEditParentId}
//         setEditDesignFile={setEditDesignFile}
//         openPreview={openPreview}
//         openDesign={openDesign}
//         deleteDesignForPart={deleteDesignForPart}
//         inlineDesignPartId={inlineDesignPartId}
//         setInlineDesignFile={setInlineDesignFile}
//         submitInlineDesignUpload={submitInlineDesignUpload}
//         cancelInlineDesignUpload={cancelInlineDesignUpload}
//         startInlineDesignUpload={startInlineDesignUpload}
//         changePartsPage={changePartsPage}
//         partsPage={partsPage}
//         partsTotalPages={partsTotalPages}
//         saveEditPart={saveEditPart}
//         cancelEditPart={cancelEditPart}
//         startEditPart={startEditPart}
//         deletePart={deletePart}
//         openSubpartsViewer={openSubpartsViewer}
//         partResponseText={partResponseText}
//         searchBy={searchBy}
//         setSearchBy={setSearchBy}
//         searchText={searchText}
//         setSearchText={setSearchText}
//         partsCompanyCodeFilter={partsCompanyCodeFilter}
//         setPartsCompanyCodeFilter={setPartsCompanyCodeFilter}
//         availableCompanyCodes={availableCompanyCodes}
//         thicknessSort={thicknessSort}
//         setThicknessSort={setThicknessSort}
//         runSearch={runSearch}
//         newPartName={newPartName}
//         setNewPartName={setNewPartName}
//         newPartCompanyCode={newPartCompanyCode}
//         setNewPartCompanyCode={setNewPartCompanyCode}
//         newPartThickness={newPartThickness}
//         setNewPartThickness={setNewPartThickness}
//         newPartParentId={newPartParentId}
//         setNewPartParentId={setNewPartParentId}
//         newPartDesignFile={newPartDesignFile}
//         setNewPartDesignFile={setNewPartDesignFile}
//         newPartSubpartsJson={newPartSubpartsJson}
//         setNewPartSubpartsJson={setNewPartSubpartsJson}
//         newPartSubparts={newPartSubparts}
//         addNewPartSubpartRow={addNewPartSubpartRow}
//         updateNewPartSubpartRow={updateNewPartSubpartRow}
//         removeNewPartSubpartRow={removeNewPartSubpartRow}
//         submitNewPart={submitNewPart}
//         newSubpartParentInput={newSubpartParentInput}
//         setNewSubpartParentInput={setNewSubpartParentInput}
//         newSubpartName={newSubpartName}
//         setNewSubpartName={setNewSubpartName}
//         newSubpartThickness={newSubpartThickness}
//         setNewSubpartThickness={setNewSubpartThickness}
//         newSubpartBomQty={newSubpartBomQty}
//         setNewSubpartBomQty={setNewSubpartBomQty}
//         newSubpartDesignFile={newSubpartDesignFile}
//         setNewSubpartDesignFile={setNewSubpartDesignFile}
//         submitNewSubpart={submitNewSubpart}
//         designPartId={designPartId}
//         setDesignPartId={setDesignPartId}
//         designPartOptions={designPartOptions}
//         designFile={designFile}
//         setDesignFile={setDesignFile}
//         uploadDesignFile={uploadDesignFile}
//       />

//       {previewOpen && (
//         <div
//           className="modalBackdrop"
//           onClick={closePreview}
//           style={{ zIndex: 1100 }}
//         >
//           <div className="modalCard" onClick={(e) => e.stopPropagation()}>
//             <div className="modalHeader">
//               <h3>CAD Preview</h3>
//               <button className="secondary" onClick={closePreview}>
//                 Close
//               </button>
//             </div>
//             {previewPart && (
//               <div className="previewActions">
//                 <div className="previewPrimaryActions">
//                   <button
//                     className="secondary"
//                     onClick={() => openDesign(previewPart.id, true)}
//                     disabled={previewLoading || !previewPart.hasDesign}
//                   >
//                     Download
//                   </button>
//                   <button
//                     className="secondary"
//                     onClick={handlePreviewDesignDelete}
//                     disabled={previewLoading || !previewPart.hasDesign}
//                   >
//                     Delete Design
//                   </button>
//                 </div>
//                 <div className="previewUploadActions">
//                   <input
//                     type="file"
//                     accept=".dwg,.dxf,.pdf"
//                     onChange={(e) =>
//                       setPreviewUploadFile(
//                         e.target.files && e.target.files[0]
//                           ? e.target.files[0]
//                           : null,
//                       )
//                     }
//                   />
//                   <button
//                     onClick={handlePreviewDesignUpload}
//                     disabled={previewLoading}
//                   >
//                     {previewPart.hasDesign ? "Update Design" : "Upload Design"}
//                   </button>
//                 </div>
//               </div>
//             )}
//             <p className="modalMeta">{previewFileName}</p>
//             {previewIsDwg && (
//               <p className="modalHint">
//                 DWG preview in browser is not directly supported here yet.
//                 Please upload DXF for in-app rendering.
//               </p>
//             )}
//             {previewLoading && (
//               <p className="modalHint">Loading CAD preview...</p>
//             )}
//             {previewError && <p className="previewFallback">{previewError}</p>}
//             <div className="previewCanvasHost" ref={previewCanvasRef}>
//               {!previewLoading && !previewError && previewIsDwg && (
//                 <p className="previewFallback">
//                   DWG file loaded. Convert to DXF to preview inside this page.
//                 </p>
//               )}
//             </div>
//           </div>
//         </div>
//       )}
//       {subpartsViewerOpen && (
//         <div className="modalBackdrop" onClick={closeSubpartsViewer}>
//           <div className="modalCard" onClick={(e) => e.stopPropagation()}>
//             <div className="modalHeader">
//               <h3>Associated Subparts</h3>
//               <button className="secondary" onClick={closeSubpartsViewer}>
//                 Close
//               </button>
//             </div>
//             <p className="modalMeta">{subpartsViewerTitle}</p>
//             {subpartsViewerLoading && (
//               <p className="modalHint">Loading associated subparts...</p>
//             )}
//             {!subpartsViewerLoading && subpartsViewerError && (
//               <p className="previewFallback">{subpartsViewerError}</p>
//             )}
//             {!subpartsViewerLoading &&
//               !subpartsViewerError &&
//               subpartsViewerRows.length > 0 && (
//                 <div className="tableWrap">
//                   <table>
//                     <thead>
//                       <tr>
//                         <th>ID</th>
//                         <th>Name</th>
//                         <th>Part Code</th>
//                         <th>Thickness</th>
//                         <th>BOM Qty</th>
//                         <th>Parent ID</th>
//                         <th>Level</th>
//                         <th>Design</th>
//                         <th>Action</th>
//                       </tr>
//                     </thead>
//                     <tbody>
//                       {subpartsViewerRows.map((part) => {
//                         const isEditingSubpart = subpartsEditingId === part.id;
//                         return (
//                           <tr key={`${part.id}-${part.level}`}>
//                             <td>{part.id}</td>
//                             <td>
//                               {isEditingSubpart ? (
//                                 <input
//                                   value={subpartsEditName}
//                                   onChange={(e) =>
//                                     setSubpartsEditName(e.target.value)
//                                   }
//                                 />
//                               ) : (
//                                 `${"  ".repeat(part.level || 0)}${part.name}`
//                               )}
//                             </td>
//                             <td>{part.partNumber || "-"}</td>
//                             <td>
//                               {isEditingSubpart ? (
//                                 <input
//                                   value={subpartsEditThickness}
//                                   onChange={(e) =>
//                                     setSubpartsEditThickness(e.target.value)
//                                   }
//                                   placeholder="10mm"
//                                 />
//                               ) : (
//                                 part.thickness || "-"
//                               )}
//                             </td>
//                             <td>
//                               {isEditingSubpart ? (
//                                 <input
//                                   type="number"
//                                   min="0.001"
//                                   step="0.001"
//                                   value={subpartsEditBomQty}
//                                   onChange={(e) =>
//                                     setSubpartsEditBomQty(e.target.value)
//                                   }
//                                   placeholder={
//                                     part.parentId != null ? "1" : "optional"
//                                   }
//                                 />
//                               ) : (
//                                 (part.bomQty ?? "-")
//                               )}
//                             </td>
//                             <td>
//                               {isEditingSubpart ? (
//                                 <input
//                                   value={subpartsEditParentId}
//                                   onChange={(e) =>
//                                     setSubpartsEditParentId(e.target.value)
//                                   }
//                                   placeholder="blank for root"
//                                 />
//                               ) : (
//                                 (part.parentId ?? "-")
//                               )}
//                             </td>
//                             <td>{part.level ?? "-"}</td>
//                             <td>
//                               <button
//                                 className="secondary"
//                                 onClick={() => openPreview(part, "subparts")}
//                                 disabled={subpartsViewerLoading}
//                               >
//                                 View
//                               </button>
//                             </td>
//                             <td>
//                               <div className="actions">
//                                 {isEditingSubpart ? (
//                                   <>
//                                     <button
//                                       onClick={saveSubpartEdit}
//                                       disabled={subpartsViewerLoading}
//                                     >
//                                       {subpartsViewerLoading
//                                         ? "Saving..."
//                                         : "Save"}
//                                     </button>
//                                     <button
//                                       className="secondary"
//                                       onClick={cancelSubpartEdit}
//                                       disabled={subpartsViewerLoading}
//                                     >
//                                       Cancel
//                                     </button>
//                                   </>
//                                 ) : (
//                                   <>
//                                     <button
//                                       className="secondary"
//                                       onClick={() => startSubpartEdit(part)}
//                                       disabled={subpartsViewerLoading}
//                                     >
//                                       Edit
//                                     </button>
//                                     <button
//                                       className="danger"
//                                       onClick={() => deleteSubpart(part.id)}
//                                       disabled={subpartsViewerLoading}
//                                     >
//                                       Delete
//                                     </button>
//                                   </>
//                                 )}
//                               </div>
//                             </td>
//                           </tr>
//                         );
//                       })}
//                     </tbody>
//                   </table>
//                 </div>
//               )}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// export default App;

import { useEffect, useMemo, useRef, useState } from "react";
import DxfParser from "dxf-parser";
import { Viewer } from "three-dxf";
import MonitoringSection from "./components/MonitoringSection";
import PartsSection from "./components/PartsSection";
import PartsScheduleSection from "./components/PartsScheduleSection";
import BomSection from "./components/BomSection";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch, apiUrl } from "./api";
import {
  normalizeThicknessValue,
  flattenParts,
  formatSchedulePrintDate,
  formatSchedulePrintDay,
  formatSchedulePrintQty,
  parseOptionalPositiveNumber,
  createEmptySubpartRow,
  isAllowedDesignFileName,
} from "./utils";

const today = new Date().toISOString().slice(0, 10);
const emptyMessage = { type: "", text: "" };

function roundQty(value) {
  return Math.round(Number(value || 0) * 1000) / 1000;
}

function buildPrintableSchedule(rows, partsById) {
  const rowsByDate = new Map();
  const partNames = new Set();

  for (const row of rows || []) {
    if (!row?.targetDate || !row?.partName) {
      continue;
    }

    const dateKey = row.targetDate;
    const part = partsById.get(Number(row.referenceId));
    const partNumber = (part?.partNumber || "").trim();
    const partName = row.partName.trim();
    const partLabel = partNumber ? `${partNumber} - ${partName}` : partName;
    const dailyQty = Number(row.dailyQty ?? 0);

    if (!rowsByDate.has(dateKey)) {
      rowsByDate.set(dateKey, new Map());
    }
    const qtyByPart = rowsByDate.get(dateKey);
    qtyByPart.set(
      partLabel,
      (qtyByPart.get(partLabel) || 0) +
        (Number.isFinite(dailyQty) ? dailyQty : 0),
    );
    partNames.add(partLabel);
  }

  const orderedPartNames = [...partNames].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );

  const orderedRows = [...rowsByDate.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, qtyByPart], index) => ({
      dateKey,
      dateLabel: formatSchedulePrintDate(dateKey),
      dayLabel: formatSchedulePrintDay(dateKey),
      workingDay: index + 1,
      qtyByPart,
    }));

  return {
    partNames: orderedPartNames,
    rows: orderedRows,
  };
}

function collectDescendantBomRows(part, baseQty, level, factor, accumulator) {
  for (const child of part?.subparts || []) {
    const bomQty = Number(child?.bomQty ?? 0);
    if (!Number.isFinite(bomQty) || bomQty <= 0) {
      continue;
    }

    const childFactor = roundQty(factor * bomQty);
    const requiredQty = roundQty(baseQty * bomQty);
    const existing = accumulator.get(child.id);

    accumulator.set(child.id, {
      id: child.id,
      name: child.name || `Part ${child.id}`,
      partNumber: child.partNumber || "-",
      thickness: child.thickness || "-",
      level,
      factor: childFactor,
      totalQty: roundQty((existing?.totalQty || 0) + requiredQty),
    });

    collectDescendantBomRows(
      child,
      requiredQty,
      level + 1,
      childFactor,
      accumulator,
    );
  }
}

function isMainPartsScheduleSnapshot(snapshot) {
  const generatedFor = (snapshot?.generatedFor || "").trim().toLowerCase();
  return generatedFor === "main parts schedule";
}

function summarizePartScheduleRows(rows) {
  const normalizedRows = Array.isArray(rows) ? rows : [];
  const selectedIds = [
    ...new Set(
      normalizedRows
        .map((row) => Number(row?.referenceId))
        .filter((id) => Number.isFinite(id) && id > 0),
    ),
  ];
  const qtyById = {};
  for (const id of selectedIds) {
    const rowsForPart = normalizedRows.filter(
      (row) => Number(row?.referenceId) === id,
    );
    const totalQtyFromRow = rowsForPart.find((row) =>
      Number.isFinite(Number(row?.totalQty)),
    )?.totalQty;
    const totalQty =
      totalQtyFromRow != null
        ? roundQty(totalQtyFromRow)
        : roundQty(
            rowsForPart.reduce(
              (sum, row) => sum + Number(row?.dailyQty || 0),
              0,
            ),
          );
    qtyById[id] = String(totalQty);
  }
  return {
    rows: normalizedRows,
    selectedIds,
    qtyById,
  };
}

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const normalizedPath = location.pathname.replace(/\/+$/u, "") || "/";
  const activeTab = /(^|\/)monitoring(?:\/|$)/u.test(normalizedPath)
    ? "monitoring"
    : /(^|\/)parts-schedule(?:\/|$)/u.test(normalizedPath)
      ? "parts-schedule"
      : /(^|\/)bom(?:\/|$)/u.test(normalizedPath)
        ? "bom"
        : /(^|\/)parts(?:\/|$)/u.test(normalizedPath)
          ? "parts"
          : "parts-schedule";

  const [loading, setLoading] = useState(false);

  const [allParts, setAllParts] = useState([]);
  const [partsCatalog, setPartsCatalog] = useState([]);
  const [partTree, setPartTree] = useState([]);
  const [partsLoading, setPartsLoading] = useState(false);
  const [partResponseText, setPartResponseText] = useState(
    "No parts action yet.",
  );
  const [partsFormMessage, setPartsFormMessage] = useState({
    type: "",
    text: "",
  });
  const [partsFormContext, setPartsFormContext] = useState("global");
  const [searchBy, setSearchBy] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [partsCompanyCodeFilter, setPartsCompanyCodeFilter] = useState("");
  const [thicknessSort, setThicknessSort] = useState("none");
  const [partsPageMode, setPartsPageMode] = useState("manage");
  const [partsPage, setPartsPage] = useState(0);
  const [partsSize, setPartsSize] = useState(50);
  const [partsTotalPages, setPartsTotalPages] = useState(1);
  const [partsResultsMode, setPartsResultsMode] = useState("roots");

  const [newPartName, setNewPartName] = useState("");
  const [newPartCompanyCode, setNewPartCompanyCode] = useState("BE");
  const [newPartThickness, setNewPartThickness] = useState("");
  const [newPartParentId, setNewPartParentId] = useState("");
  const [newPartSubpartsJson, setNewPartSubpartsJson] = useState("[]");
  const [newPartSubparts, setNewPartSubparts] = useState([
    createEmptySubpartRow(),
  ]);
  const [newPartDesignFile, setNewPartDesignFile] = useState(null);

  const [newSubpartParentInput, setNewSubpartParentInput] = useState("");
  const [newSubpartName, setNewSubpartName] = useState("");
  const [newSubpartThickness, setNewSubpartThickness] = useState("");
  const [newSubpartBomQty, setNewSubpartBomQty] = useState("");
  const [newSubpartDesignFile, setNewSubpartDesignFile] = useState(null);
  const [designPartId, setDesignPartId] = useState("");
  const [designFile, setDesignFile] = useState(null);
  const [editingPart, setEditingPart] = useState(null);
  const [editName, setEditName] = useState("");
  const [editCompanyCode, setEditCompanyCode] = useState("BE");
  const [editThickness, setEditThickness] = useState("");
  const [editBomQty, setEditBomQty] = useState("");
  const [editParentId, setEditParentId] = useState("");
  const [editDesignFile, setEditDesignFile] = useState(null);
  const [inlineDesignPartId, setInlineDesignPartId] = useState(null);
  const [inlineDesignFile, setInlineDesignFile] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPart, setPreviewPart] = useState(null);
  const [previewContext, setPreviewContext] = useState("parts");
  const [previewFileName, setPreviewFileName] = useState("");
  const [previewIsDwg, setPreviewIsDwg] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [previewDxf, setPreviewDxf] = useState(null);
  const [previewUploadFile, setPreviewUploadFile] = useState(null);
  const [subpartsViewerOpen, setSubpartsViewerOpen] = useState(false);
  const [subpartsViewerRootId, setSubpartsViewerRootId] = useState(null);
  const [subpartsViewerTitle, setSubpartsViewerTitle] = useState("");
  const [subpartsViewerRows, setSubpartsViewerRows] = useState([]);
  const [subpartsViewerLoading, setSubpartsViewerLoading] = useState(false);
  const [subpartsViewerError, setSubpartsViewerError] = useState("");
  const [subpartsEditingId, setSubpartsEditingId] = useState(null);
  const [subpartsEditName, setSubpartsEditName] = useState("");
  const [subpartsEditThickness, setSubpartsEditThickness] = useState("");
  const [subpartsEditBomQty, setSubpartsEditBomQty] = useState("");
  const [subpartsEditParentId, setSubpartsEditParentId] = useState("");
  const [subpartsDesignPartId, setSubpartsDesignPartId] = useState(null);
  const [subpartsDesignFile, setSubpartsDesignFile] = useState(null);
  const [partsScheduleStartDate, setPartsScheduleStartDate] = useState(today);
  const [partsScheduleWorkingDays, setPartsScheduleWorkingDays] = useState("0");
  const [partsScheduleSelectedPartIds, setPartsScheduleSelectedPartIds] =
    useState([]);
  const [partsScheduleQtyByPartId, setPartsScheduleQtyByPartId] = useState({});
  const [partsScheduleRows, setPartsScheduleRows] = useState([]);
  const [partsScheduleStatusText, setPartsScheduleStatusText] = useState(
    "No main-parts schedule generated yet.",
  );
  const [monitoringData, setMonitoringData] = useState({
    snapshotId: null,
    generatedDate: "",
    generatedAt: "",
    generatedFor: "",
    totalRows: 0,
    parts: [],
    days: [],
  });
  const [monitoringLoading, setMonitoringLoading] = useState(false);
  const [monitoringMessage, setMonitoringMessage] = useState(emptyMessage);
  const [monitoringSnapshotMonth, setMonitoringSnapshotMonth] = useState(
    today.slice(0, 7),
  );
  const [monitoringSnapshotResults, setMonitoringSnapshotResults] = useState(
    [],
  );
  const [monitoringSelectedSnapshotId, setMonitoringSelectedSnapshotId] =
    useState("");
  const [monitoringSelectedPartId, setMonitoringSelectedPartId] = useState("");
  const [partsScheduleFormMessage, setPartsScheduleFormMessage] =
    useState(emptyMessage);
  const [partsScheduleFormContext, setPartsScheduleFormContext] =
    useState("generate");
  const [partsSchedulePageMode, setPartsSchedulePageMode] = useState("manage");
  const [partsSchedulePrintTitle, setPartsSchedulePrintTitle] = useState(
    "Main Parts Schedule",
  );
  const [partsScheduleSnapshotMonth, setPartsScheduleSnapshotMonth] = useState(
    today.slice(0, 7),
  );
  const [
    partsScheduleSnapshotGeneratedDate,
    setPartsScheduleSnapshotGeneratedDate,
  ] = useState(today);
  const [partsScheduleSnapshotTargetDate, setPartsScheduleSnapshotTargetDate] =
    useState(today);
  const [partsScheduleSnapshotResults, setPartsScheduleSnapshotResults] =
    useState([]);
  const [partsScheduleSelectedSnapshotId, setPartsScheduleSelectedSnapshotId] =
    useState("");
  const [bomSnapshotMonth, setBomSnapshotMonth] = useState(today.slice(0, 7));
  const [bomSnapshotGeneratedDate, setBomSnapshotGeneratedDate] =
    useState(today);
  const [bomSnapshotTargetDate, setBomSnapshotTargetDate] = useState(today);
  const [bomSnapshotResults, setBomSnapshotResults] = useState([]);
  const [bomSelectedSnapshotId, setBomSelectedSnapshotId] = useState("");
  const [bomFormMessage, setBomFormMessage] = useState(emptyMessage);
  const [bomStatusText, setBomStatusText] = useState(
    "No BOM schedule selected yet.",
  );
  const [bomSelectedScheduleRows, setBomSelectedScheduleRows] = useState([]);
  const [bomSelectedScheduleTitle, setBomSelectedScheduleTitle] = useState("");
  const [bomSelectedPartId, setBomSelectedPartId] = useState("");
  const [bomGeneratedPartId, setBomGeneratedPartId] = useState(null);
  const previewCanvasRef = useRef(null);
  const previewViewerRef = useRef(null);

  const partsById = useMemo(() => {
    const map = new Map();
    for (const part of partsCatalog) {
      map.set(part.id, part);
    }
    return map;
  }, [partsCatalog]);

  const availableThicknesses = useMemo(() => {
    const vals = new Set();
    for (const part of partsCatalog) {
      if (part.thickness && part.thickness.trim()) {
        vals.add(part.thickness.trim());
      }
    }
    return [...vals].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }),
    );
  }, [partsCatalog]);

  const rootParts = useMemo(() => {
    const source =
      partTree.length > 0
        ? partTree
        : partsCatalog.filter((part) => part.parentId == null);
    return [...source].sort((a, b) =>
      (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
      }),
    );
  }, [partTree, partsCatalog]);

  const partTreeById = useMemo(() => {
    const map = new Map();
    const visit = (part) => {
      if (!part?.id) {
        return;
      }
      map.set(part.id, part);
      for (const child of part.subparts || []) {
        visit(child);
      }
    };
    for (const root of partTree) {
      visit(root);
    }
    return map;
  }, [partTree]);

  const printablePartsSchedule = useMemo(
    () => buildPrintableSchedule(partsScheduleRows, partsById),
    [partsScheduleRows, partsById],
  );

  const availableCompanyCodes = useMemo(() => {
    return [
      ...new Set(
        partsCatalog
          .map((part) => (part.companyCode || "").trim())
          .filter(Boolean),
      ),
    ].sort((left, right) => left.localeCompare(right));
  }, [partsCatalog]);

  const monitoringMonthOptions = useMemo(() => {
    const months = [];
    const todayDate = new Date();
    for (let index = -12; index <= 12; index += 1) {
      const monthDate = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth() + index,
        1,
      );
      const year = monthDate.getFullYear();
      const month = String(monthDate.getMonth() + 1).padStart(2, "0");
      months.push(`${year}-${month}`);
    }
    if (monitoringSnapshotMonth && !months.includes(monitoringSnapshotMonth)) {
      months.push(monitoringSnapshotMonth);
    }
    return [...new Set(months)].sort((left, right) =>
      right.localeCompare(left),
    );
  }, [monitoringSnapshotMonth]);

  const designPartOptions = useMemo(() => {
    return [...partsCatalog]
      .sort((left, right) => {
        const byNumber = (left.partNumber || "").localeCompare(
          right.partNumber || "",
          undefined,
          { sensitivity: "base" },
        );
        if (byNumber !== 0) return byNumber;
        return (left.name || "").localeCompare(right.name || "", undefined, {
          sensitivity: "base",
        });
      })
      .map((part) => ({
        id: part.id,
        label: `${part.partNumber || `Part ${part.id}`} - ${part.name || "-"}`,
      }));
  }, [partsCatalog]);

  const bomAvailableParts = useMemo(() => {
    const partIds = [
      ...new Set(
        bomSelectedScheduleRows
          .map((row) => Number(row?.referenceId))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    ];

    return partIds
      .map((id) => {
        const scheduleRowsForPart = bomSelectedScheduleRows.filter(
          (row) => Number(row?.referenceId) === id,
        );
        const totalQty = roundQty(
          scheduleRowsForPart.reduce(
            (sum, row) => sum + Number(row?.dailyQty || 0),
            0,
          ),
        );
        const part = partTreeById.get(id);
        return {
          id,
          name: part?.name || scheduleRowsForPart[0]?.partName || `Part ${id}`,
          partNumber: part?.partNumber || "-",
          totalQty,
        };
      })
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [bomSelectedScheduleRows, partTreeById]);

  const bomSummary = useMemo(() => {
    const parentGroups = [];
    const overallMap = new Map();
    const scheduleParentIds =
      bomGeneratedPartId != null ? [Number(bomGeneratedPartId)] : [];

    for (const rootId of scheduleParentIds) {
      const rootPart = partTreeById.get(rootId);
      if (!rootPart) {
        continue;
      }

      const scheduleRowsForParent = bomSelectedScheduleRows.filter(
        (row) => Number(row.referenceId) === Number(rootId),
      );
      if (scheduleRowsForParent.length === 0) {
        continue;
      }

      const itemMap = new Map();
      let totalParentQty = 0;
      for (const row of scheduleRowsForParent) {
        const dailyQty = Number(row.dailyQty ?? 0);
        if (!Number.isFinite(dailyQty) || dailyQty <= 0) {
          continue;
        }
        totalParentQty = roundQty(totalParentQty + dailyQty);
        collectDescendantBomRows(rootPart, dailyQty, 1, 1, itemMap);
      }

      const items = [...itemMap.values()].sort((a, b) => {
        if (a.level !== b.level) {
          return a.level - b.level;
        }
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });

      for (const item of items) {
        const existing = overallMap.get(item.id);
        overallMap.set(item.id, {
          ...item,
          totalQty: roundQty((existing?.totalQty || 0) + item.totalQty),
        });
      }

      parentGroups.push({
        parentId: rootPart.id,
        parentName: rootPart.name || `Part ${rootPart.id}`,
        parentPartNumber: rootPart.partNumber || "-",
        parentThickness: rootPart.thickness || "-",
        totalParentQty,
        items,
      });
    }

    const overallItems = [...overallMap.values()].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );

    return {
      parentGroups,
      overallItems,
      hasData:
        parentGroups.some((group) => group.items.length > 0) ||
        overallItems.length > 0,
    };
  }, [bomGeneratedPartId, partTreeById, bomSelectedScheduleRows]);

  useEffect(() => {
    if (!bomSelectedSnapshotId && partsScheduleRows.length > 0) {
      setBomSelectedScheduleRows(partsScheduleRows);
      setBomSelectedScheduleTitle(partsSchedulePrintTitle || "");
      setBomSelectedPartId("");
      setBomGeneratedPartId(null);
      setBomStatusText("Using the latest generated Main Parts Schedule.");
    }
  }, [bomSelectedSnapshotId, partsScheduleRows, partsSchedulePrintTitle]);

  useEffect(() => {
    if (
      bomGeneratedPartId != null &&
      String(bomSelectedPartId || "") !== String(bomGeneratedPartId)
    ) {
      setBomGeneratedPartId(null);
    }
  }, [bomSelectedPartId, bomGeneratedPartId]);

  useEffect(() => {
    function cleanupPrintMode() {
      document.body.classList.remove("printing-schedule");
    }

    window.addEventListener("afterprint", cleanupPrintMode);
    return () => {
      window.removeEventListener("afterprint", cleanupPrintMode);
      cleanupPrintMode();
    };
  }, []);

  async function callPartsApi(url, page = 0, size = partsSize, options = {}) {
    const { preserveNotice = false } = options;
    if (!preserveNotice) {
      setPartsFormContext("searchParts");
    }
    setPartsLoading(true);
    if (!preserveNotice) {
      setPartsFormMessage({ type: "", text: "" });
    }
    try {
      const hasParams = url.includes("?");
      const fetchUrl =
        url === "/api/parts" ||
        url === "/api/parts/roots" ||
        url.startsWith("/api/parts/search")
          ? `${url}${hasParams ? "&" : "?"}page=${page}&size=${size}`
          : url;

      const { status, data: json } = await apiFetch(fetchUrl);
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];

      let rawParts = data;
      if (data && typeof data === "object" && Array.isArray(data.content)) {
        rawParts = data.content;
        setPartsTotalPages(data.totalPages || 1);
        setPartsPage(data.number || 0);
      } else {
        setPartsTotalPages(1);
        setPartsPage(0);
      }

      const flat = Array.isArray(rawParts)
        ? rawParts
        : flattenParts([rawParts]);
      setAllParts(flat);
      if (url === "/api/parts") {
        setPartsCatalog(flat);
      }
      if (!preserveNotice) {
        setPartsFormMessage({
          type: "success",
          text: json?.message || `Loaded ${flat.length} part(s).`,
        });
      }
      setPartResponseText(
        JSON.stringify({ status, count: flat.length }, null, 2),
      );
    } catch (error) {
      if (!preserveNotice) {
        setPartsFormMessage({
          type: "error",
          text: "Network error while loading parts.",
        });
      }
      setPartResponseText(`Request failed: ${error.message}`);
    } finally {
      setPartsLoading(false);
    }
  }

  function changePartsPage(newPage) {
    if (newPage < 0 || newPage >= partsTotalPages) return;
    if (partsResultsMode === "roots") {
      callPartsApi("/api/parts/roots", newPage, partsSize);
      return;
    }
    if (searchBy !== "all" && searchText.trim()) {
      const term = searchText.trim();
      if (searchBy === "name") {
        callPartsApi(
          `/api/parts/search/name?name=${encodeURIComponent(term)}`,
          newPage,
          partsSize,
        );
      } else if (searchBy === "thickness") {
        const normalized = normalizeThicknessValue(term);
        callPartsApi(
          `/api/parts/search?thickness=${encodeURIComponent(normalized)}`,
          newPage,
          partsSize,
        );
      } else if (searchBy === "id") {
        callPartsApi(
          `/api/parts/${encodeURIComponent(term)}`,
          newPage,
          partsSize,
        );
      }
    } else {
      callPartsApi("/api/parts", newPage, partsSize);
    }
  }

  function getCurrentPartsListUrl() {
    return partsResultsMode === "roots" ? "/api/parts/roots" : "/api/parts";
  }

  async function refreshPartsCatalog() {
    try {
      const { data: json } = await apiFetch("/api/parts?page=0&size=1000");
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];
      const rawParts = data?.content || data;
      const flat = Array.isArray(rawParts)
        ? rawParts
        : flattenParts([rawParts]);
      setPartsCatalog(flat);

      const treeResponse = await apiFetch("/api/parts/tree");
      const treeData =
        treeResponse.data?.status === "success" &&
        treeResponse.data.data !== undefined
          ? treeResponse.data.data
          : treeResponse.data || [];
      setPartTree(Array.isArray(treeData) ? treeData : []);
    } catch {
      // silently ignore background catalog refresh failures
    }
  }

  async function createPart(payload, parentId) {
    setPartsLoading(true);
    setPartsFormMessage({ type: "", text: "" });
    try {
      const parentParam = parentId
        ? `?parentId=${encodeURIComponent(parentId)}`
        : "";
      const {
        status,
        text,
        data: json,
      } = await apiFetch(`/api/parts${parentParam}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const createdPart =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      setPartResponseText(`status: ${status}\n${text}`);
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize, {
        preserveNotice: true,
      });
      await refreshPartsCatalog();
      return createdPart;
    } catch (error) {
      setPartsFormMessage({
        type: "error",
        text: parentId ? "Unable to add subpart." : "Unable to add part.",
      });
      setPartResponseText(`Create failed: ${error.message}`);
      return null;
    } finally {
      setPartsLoading(false);
    }
  }

  function generatePartSchedule() {
    setScheduleFormContext("generatePart");
    const partInput = partId.trim();
    if (!partInput) {
      setScheduleFormMessage({
        type: "error",
        text: "Part ID or exact Part Name is required.",
      });
      setResponseText("Please enter a part id or exact part name.");
      return;
    }

    let resolvedPartId = partInput;
    let resolvedPartName = "";
    if (!/^\d+$/u.test(partInput)) {
      const matches = partsCatalog.filter(
        (p) => (p.name || "").trim().toLowerCase() === partInput.toLowerCase(),
      );
      if (matches.length === 0) {
        setScheduleFormMessage({
          type: "error",
          text: "Part name not found. Enter a valid ID or exact name.",
        });
        return;
      }
      if (matches.length > 1) {
        setScheduleFormMessage({
          type: "error",
          text: "Part name is not unique. Please enter Part ID.",
        });
        return;
      }
      resolvedPartId = String(matches[0].id);
      resolvedPartName = matches[0].name || "";
    } else {
      const found = partsById.get(Number(partInput));
      resolvedPartName = found?.name || `Part ${partInput}`;
    }

    if (!qty || Number(qty) <= 0) {
      setScheduleFormMessage({
        type: "error",
        text: "Qty must be greater than 0.",
      });
      return;
    }
    if (!startDate) {
      setScheduleFormMessage({
        type: "error",
        text: "Start date is required.",
      });
      return;
    }
    if (!workingDays || Number(workingDays) < 1) {
      setScheduleFormMessage({
        type: "error",
        text: "Working days must be at least 1.",
      });
      return;
    }
    const monthText = startDate ? startDate.slice(0, 7) : "";
    setSchedulePrintTitle(
      `Schedule - ${resolvedPartName || `Part ${resolvedPartId}`} - ${monthText || "N/A"}`,
    );
    setSchedulePageMode("results");
    callApi(`/api/schedules/parts/${resolvedPartId}`, {
      method: "POST",
      body: JSON.stringify(requestBody),
    });
  }

  function generateThicknessBatch() {
    setScheduleFormContext("generateThicknessBatch");
    const thickness = normalizeThicknessValue(thicknessBatchThickness);
    if (!thickness) {
      setScheduleFormMessage({
        type: "error",
        text: "Select thickness first.",
      });
      return;
    }
    if (!thicknessBatchStartDate) {
      setScheduleFormMessage({
        type: "error",
        text: "Start date is required.",
      });
      return;
    }
    if (!thicknessBatchWorkingDays || Number(thicknessBatchWorkingDays) < 1) {
      setScheduleFormMessage({
        type: "error",
        text: "Working days must be at least 1.",
      });
      return;
    }
    if (thicknessBatchSelectedPartIds.length === 0) {
      setScheduleFormMessage({
        type: "error",
        text: "Select at least one part for thickness batch.",
      });
      return;
    }

    const partQtys = thicknessBatchSelectedPartIds.map((id) => ({
      partId: id,
      qty: Number(thicknessBatchQtyByPartId[id] || 0),
    }));
    if (partQtys.some((p) => !p.qty || p.qty <= 0)) {
      setScheduleFormMessage({
        type: "error",
        text: "All selected part quantities must be greater than 0.",
      });
      return;
    }

    setSchedulePrintTitle(
      `Schedule - Thickness Batch - ${thicknessBatchStartDate ? thicknessBatchStartDate.slice(0, 7) : "N/A"}`,
    );
    setSchedulePageMode("results");
    callApi("/api/schedules/thickness/batch", {
      method: "POST",
      body: JSON.stringify({
        thickness,
        startDate: thicknessBatchStartDate,
        workingDays: Number(thicknessBatchWorkingDays),
        partQtys,
      }),
    });
  }

  function generateThicknessSchedule() {
    setScheduleFormContext("generateThickness");
    const thickness = normalizeThicknessValue(thicknessSchedule);
    if (!thickness) {
      setScheduleFormMessage({ type: "error", text: "Thickness is required." });
      setResponseText("Please enter thickness.");
      return;
    }
    if (!qty || Number(qty) <= 0) {
      setScheduleFormMessage({
        type: "error",
        text: "Qty must be greater than 0.",
      });
      return;
    }
    setSchedulePrintTitle(
      `Schedule - ${thickness} - ${startDate ? startDate.slice(0, 7) : "N/A"}`,
    );
    setSchedulePageMode("results");
    callApi(`/api/schedules/parts/thickness/${encodeURIComponent(thickness)}`, {
      method: "POST",
      body: JSON.stringify(requestBody),
    });
  }

  function generateBatchSchedule() {
    setScheduleFormContext("generateBatch");
    if (!batchStartDate) {
      setScheduleFormMessage({
        type: "error",
        text: "Start date is required.",
      });
      return;
    }
    if (!batchWorkingDays || Number(batchWorkingDays) < 1) {
      setScheduleFormMessage({
        type: "error",
        text: "Working days must be at least 1.",
      });
      return;
    }
    if (batchSelectedPartIds.length === 0) {
      setScheduleFormMessage({
        type: "error",
        text: "Select at least one part for batch schedule.",
      });
      return;
    }
    const partSchedules = batchSelectedPartIds.map((id) => ({
      partId: id,
      qty: Number(batchQtyByPartId[id] || 0),
    }));
    if (partSchedules.some((p) => !p.qty || p.qty <= 0)) {
      setScheduleFormMessage({
        type: "error",
        text: "All selected part quantities must be greater than 0.",
      });
      return;
    }
    setSchedulePrintTitle(
      `Schedule - Batch - ${batchStartDate ? batchStartDate.slice(0, 7) : "N/A"}`,
    );
    setSchedulePageMode("results");
    callApi("/api/schedules/batch", {
      method: "POST",
      body: JSON.stringify({
        startDate: batchStartDate,
        workingDays: Number(batchWorkingDays),
        partSchedules,
      }),
    });
  }

  async function generatePartsSchedule() {
    setPartsScheduleFormContext("generate");
    setPartsScheduleFormMessage(emptyMessage);

    if (!partsScheduleStartDate) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Start date is required.",
      });
      return;
    }
    if (!partsScheduleWorkingDays || Number(partsScheduleWorkingDays) < 1) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Working days should be more 0.",
      });
      return;
    }
    if (partsScheduleSelectedPartIds.length === 0) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Select at least one main part.",
      });
      return;
    }

    const partSchedules = partsScheduleSelectedPartIds.map((id) => ({
      partId: id,
      qty: Number(partsScheduleQtyByPartId[id] || 0),
    }));
    if (partSchedules.some((item) => !item.qty || item.qty <= 0)) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "All selected main-part quantities must be greater than 0.",
      });
      return;
    }
    if (partSchedules.some((item) => !Number.isInteger(item.qty))) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Main-part schedule quantities must be whole numbers.",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: json } = await apiFetch("/api/schedules/main-parts/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: partsScheduleStartDate,
          workingDays: Number(partsScheduleWorkingDays),
          partSchedules,
        }),
      });
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];
      const { rows, selectedIds } = summarizePartScheduleRows(data);
      const scheduleMonth = partsScheduleStartDate
        ? partsScheduleStartDate.slice(0, 7)
        : "";
      const qtyById = Object.fromEntries(
        partSchedules.map((item) => [item.partId, String(item.qty)]),
      );

      setPartsScheduleRows(rows);
      setPartsScheduleSelectedPartIds(selectedIds);
      setPartsScheduleQtyByPartId(qtyById);
      setPartsScheduleStatusText(
        `Loaded ${rows.length} main-part schedule row(s).`,
      );
      setPartsSchedulePrintTitle(
        `Main Parts Schedule - ${scheduleMonth || "N/A"}`,
      );
      setPartsScheduleSnapshotMonth(scheduleMonth);
      setPartsScheduleSnapshotTargetDate(partsScheduleStartDate);
      setBomSnapshotMonth(scheduleMonth);
      setBomSnapshotTargetDate(partsScheduleStartDate);
      setPartsScheduleFormMessage({
        type: "success",
        text: `Generated schedule for ${partSchedules.length} main part(s).`,
      });
      setPartsScheduleFormContext("results");
      setPartsSchedulePageMode("results");
      if (scheduleMonth) {
        await fetchPartsScheduleSnapshotList(
          `/api/schedules/snapshots?month=${encodeURIComponent(scheduleMonth)}`,
          { silent: true },
        );
        await fetchBomSnapshotList(
          `/api/schedules/snapshots?month=${encodeURIComponent(scheduleMonth)}`,
          { silent: true },
        );
      }
      setMonitoringSnapshotMonth(scheduleMonth || monitoringSnapshotMonth);
      await loadMonitoringOverview({ silent: true });
      if (scheduleMonth) {
        await searchMonitoringSnapshotsByMonth();
      }
    } catch (error) {
      setPartsScheduleFormMessage({
        type: "error",
        text: error.message || "Failed to generate main-parts schedule.",
      });
      setPartsScheduleStatusText("Failed to generate main-parts schedule.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchPartsScheduleSnapshotList(url, options = {}) {
    const { silent = false } = options;
    setLoading(true);
    if (!silent) {
      setPartsScheduleFormContext("history");
      setPartsScheduleFormMessage(emptyMessage);
    }
    try {
      const { data: json } = await apiFetch(url);
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];
      const list = Array.isArray(data.content) ? data.content : data;
      const filteredList = (Array.isArray(list) ? list : []).filter(
        isMainPartsScheduleSnapshot,
      );
      setPartsScheduleSnapshotResults(filteredList);
      setPartsScheduleSelectedSnapshotId("");
      if (!silent) {
        setPartsScheduleFormMessage({
          type: "success",
          text: `Loaded ${filteredList.length} snapshot(s).`,
        });
        setPartsScheduleStatusText(`Found ${filteredList.length} snapshot(s).`);
      }
      return filteredList;
    } catch (error) {
      if (!silent) {
        setPartsScheduleFormMessage({
          type: "error",
          text: "Network error while loading parts schedule snapshots.",
        });
      }
      return [];
    } finally {
      setLoading(false);
    }
  }

  async function loadMonitoringOverview(options = {}) {
    const { silent = false, snapshotId = null } = options;
    setMonitoringLoading(true);
    if (!silent) {
      setMonitoringMessage(emptyMessage);
    }
    try {
      const query = snapshotId
        ? `?snapshotId=${encodeURIComponent(snapshotId)}`
        : "";
      const { data: json } = await apiFetch(`/api/monitoring${query}`);
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      const normalized = data || {
        snapshotId: null,
        generatedDate: "",
        generatedAt: "",
        generatedFor: "",
        totalRows: 0,
        parts: [],
        days: [],
      };
      setMonitoringData(normalized);
      setMonitoringSelectedPartId((prev) => {
        const stillValid = normalized.parts.some(
          (part) => String(part.partId) === String(prev),
        );
        if (stillValid) return prev;
        return normalized.parts[0] ? String(normalized.parts[0].partId) : "";
      });
      setMonitoringSelectedSnapshotId(
        normalized.snapshotId ? String(normalized.snapshotId) : "",
      );
      if (!silent) {
        setMonitoringMessage({
          type: "success",
          text: normalized.snapshotId
            ? `Loaded monitoring snapshot #${normalized.snapshotId}.`
            : "No monitoring schedule available yet.",
        });
      }
    } catch (error) {
      setMonitoringData({
        snapshotId: null,
        generatedDate: "",
        generatedAt: "",
        generatedFor: "",
        totalRows: 0,
        parts: [],
        days: [],
      });
      if (!silent) {
        setMonitoringMessage({
          type: "error",
          text:
            error.message ||
            "Generate a main-parts schedule first to use monitoring.",
        });
      }
    } finally {
      setMonitoringLoading(false);
    }
  }

  async function searchMonitoringSnapshotsByMonth() {
    if (!monitoringSnapshotMonth.trim()) {
      setMonitoringMessage({
        type: "error",
        text: "Month is required (yyyy-MM).",
      });
      return;
    }
    setMonitoringLoading(true);
    try {
      const { data: json } = await apiFetch(
        `/api/schedules/snapshots?month=${encodeURIComponent(
          monitoringSnapshotMonth.trim(),
        )}`,
      );
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];
      const list = Array.isArray(data.content) ? data.content : data;
      const filteredList = (Array.isArray(list) ? list : []).filter(
        isMainPartsScheduleSnapshot,
      );
      setMonitoringSnapshotResults(filteredList);
      setMonitoringSelectedSnapshotId("");
      setMonitoringSelectedPartId("");
      setMonitoringData({
        snapshotId: null,
        generatedDate: "",
        generatedAt: "",
        generatedFor: "",
        totalRows: 0,
        parts: [],
        days: [],
      });
      setMonitoringMessage({
        type: "success",
        text: `Loaded ${filteredList.length} monitoring schedule(s).`,
      });
    } catch (error) {
      setMonitoringMessage({
        type: "error",
        text: error.message || "Failed to load monitoring schedules.",
      });
    } finally {
      setMonitoringLoading(false);
    }
  }

  async function loadMonitoringSnapshot(snapshotIdOverride) {
    const snapshotId = snapshotIdOverride || monitoringSelectedSnapshotId;
    if (!snapshotId) {
      setMonitoringMessage({
        type: "error",
        text: "Select a monitoring schedule first.",
      });
      return;
    }
    await loadMonitoringOverview({ snapshotId });
  }

  async function updateMonitoringCompletedQty(
    partId,
    targetDate,
    completedQty,
  ) {
    if (!monitoringData?.snapshotId) {
      setMonitoringMessage({
        type: "error",
        text: "No monitoring snapshot is available yet.",
      });
      return;
    }

    const numeric = Number(completedQty);
    if (!Number.isFinite(numeric) || numeric < 0) {
      setMonitoringMessage({
        type: "error",
        text: "Completed qty must be 0 or greater.",
      });
      return;
    }

    setMonitoringLoading(true);
    try {
      const { data: json } = await apiFetch("/api/monitoring/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          snapshotId: monitoringData.snapshotId,
          partId,
          targetDate,
          completedQty: numeric,
        }),
      });
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      setMonitoringData(data || monitoringData);
      setMonitoringMessage({
        type: "success",
        text: "Completed quantity updated.",
      });
    } catch (error) {
      setMonitoringMessage({
        type: "error",
        text: error.message || "Failed to update completed quantity.",
      });
    } finally {
      setMonitoringLoading(false);
    }
  }

  async function searchPartsScheduleSnapshotsByMonth() {
    setPartsScheduleFormContext("history");
    if (!partsScheduleSnapshotMonth.trim()) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Month is required (yyyy-MM).",
      });
      return;
    }
    await fetchPartsScheduleSnapshotList(
      `/api/schedules/snapshots?month=${encodeURIComponent(partsScheduleSnapshotMonth.trim())}`,
    );
  }

  async function searchPartsScheduleSnapshotsByGeneratedDate() {
    setPartsScheduleFormContext("history");
    if (!partsScheduleSnapshotGeneratedDate) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Generated date is required.",
      });
      return;
    }
    await fetchPartsScheduleSnapshotList(
      `/api/schedules/snapshots?generatedDate=${encodeURIComponent(partsScheduleSnapshotGeneratedDate)}`,
    );
  }

  async function searchPartsScheduleSnapshotsByTargetDate() {
    setPartsScheduleFormContext("history");
    if (!partsScheduleSnapshotTargetDate) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Target date is required.",
      });
      return;
    }
    await fetchPartsScheduleSnapshotList(
      `/api/schedules/snapshots/by-target-date?date=${encodeURIComponent(partsScheduleSnapshotTargetDate)}`,
    );
  }

  async function loadPartsScheduleSnapshot() {
    setPartsScheduleFormContext("history");
    if (!partsScheduleSelectedSnapshotId) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Select a snapshot first.",
      });
      return;
    }

    const selectedSummary = partsScheduleSnapshotResults.find(
      (item) => String(item.id) === String(partsScheduleSelectedSnapshotId),
    );

    setLoading(true);
    setPartsScheduleFormMessage(emptyMessage);
    try {
      const { status, data: json } = await apiFetch(
        `/api/schedules/snapshots/${encodeURIComponent(partsScheduleSelectedSnapshotId)}`,
      );
      const detail =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      const {
        rows: restoredRows,
        selectedIds: restoredIds,
        qtyById: restoredQtyById,
      } = summarizePartScheduleRows(detail?.scheduleRows);

      setPartsScheduleRows(restoredRows);
      setPartsScheduleSelectedPartIds(restoredIds);
      setPartsScheduleQtyByPartId(restoredQtyById);
      setPartsSchedulePageMode("results");
      setPartsSchedulePrintTitle(
        `Schedule - ${selectedSummary?.generatedFor || selectedSummary?.partNamesSummary || "Schedule"} - ${selectedSummary?.monthKey || "N/A"}`,
      );
      setPartsScheduleFormContext("results");
      setPartsScheduleFormMessage({
        type: "success",
        text: "Snapshot loaded successfully.",
      });
      setPartsScheduleStatusText(
        `Loaded snapshot ${detail?.id ?? partsScheduleSelectedSnapshotId} from ${detail?.generatedAt ?? "selected history"}.`,
      );
    } catch (error) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Network error while loading parts schedule snapshot.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function fetchBomSnapshotList(url, options = {}) {
    const { silent = false } = options;
    setLoading(true);
    if (!silent) {
      setBomFormMessage(emptyMessage);
    }
    try {
      const { data: json } = await apiFetch(url);
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];
      const list = Array.isArray(data.content) ? data.content : data;
      const filteredList = (Array.isArray(list) ? list : []).filter(
        isMainPartsScheduleSnapshot,
      );
      setBomSnapshotResults(filteredList);
      setBomSelectedSnapshotId("");
      setBomSelectedPartId("");
      setBomGeneratedPartId(null);
      if (!silent) {
        setBomFormMessage({
          type: "success",
          text: `Loaded ${filteredList.length} snapshot(s).`,
        });
        setBomStatusText(
          `Found ${filteredList.length} main-parts schedule snapshot(s).`,
        );
      }
      return filteredList;
    } catch (error) {
      if (!silent) {
        setBomFormMessage({
          type: "error",
          text: "Network error while loading BOM schedule history.",
        });
      }
      return [];
    } finally {
      setLoading(false);
    }
  }

  async function searchBomSnapshotsByMonth() {
    if (!bomSnapshotMonth.trim()) {
      setBomFormMessage({
        type: "error",
        text: "Month is required (yyyy-MM).",
      });
      return;
    }
    await fetchBomSnapshotList(
      `/api/schedules/snapshots?month=${encodeURIComponent(bomSnapshotMonth.trim())}`,
    );
  }

  async function searchBomSnapshotsByGeneratedDate() {
    if (!bomSnapshotGeneratedDate) {
      setBomFormMessage({
        type: "error",
        text: "Generated date is required.",
      });
      return;
    }
    await fetchBomSnapshotList(
      `/api/schedules/snapshots?generatedDate=${encodeURIComponent(bomSnapshotGeneratedDate)}`,
    );
  }

  async function searchBomSnapshotsByTargetDate() {
    if (!bomSnapshotTargetDate) {
      setBomFormMessage({
        type: "error",
        text: "Target date is required.",
      });
      return;
    }
    await fetchBomSnapshotList(
      `/api/schedules/snapshots/by-target-date?date=${encodeURIComponent(bomSnapshotTargetDate)}`,
    );
  }

  async function loadBomSnapshot() {
    if (!bomSelectedSnapshotId) {
      setBomFormMessage({
        type: "error",
        text: "Select a schedule first.",
      });
      return;
    }

    const selectedSummary = bomSnapshotResults.find(
      (item) => String(item.id) === String(bomSelectedSnapshotId),
    );

    setLoading(true);
    setBomFormMessage(emptyMessage);
    try {
      const { status, data: json } = await apiFetch(
        `/api/schedules/snapshots/${encodeURIComponent(bomSelectedSnapshotId)}`,
      );
      const detail =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      const { rows } = summarizePartScheduleRows(detail?.scheduleRows);
      setBomSelectedScheduleRows(rows);
      setBomSelectedPartId("");
      setBomGeneratedPartId(null);
      setBomSelectedScheduleTitle(
        `BOM Report - ${selectedSummary?.generatedFor || selectedSummary?.partNamesSummary || "Schedule"} - ${selectedSummary?.monthKey || "N/A"}`,
      );
      setBomFormMessage({
        type: "success",
        text: "BOM source schedule loaded successfully.",
      });
      setBomStatusText(
        `Loaded schedule snapshot ${detail?.id ?? bomSelectedSnapshotId} for BOM generation.`,
      );
    } catch (error) {
      setBomFormMessage({
        type: "error",
        text:
          error.message || "Network error while loading BOM source schedule.",
      });
    } finally {
      setLoading(false);
    }
  }

  function generateBomForSelectedPart() {
    if (!bomSelectedScheduleRows.length) {
      setBomFormMessage({
        type: "error",
        text: "Load a schedule first.",
      });
      return;
    }
    if (!bomSelectedPartId) {
      setBomFormMessage({
        type: "error",
        text: "Select a part first.",
      });
      return;
    }
    const numericPartId = Number(bomSelectedPartId);
    const selectedPart = bomAvailableParts.find(
      (part) => Number(part.id) === numericPartId,
    );
    setBomGeneratedPartId(numericPartId);
    setBomFormMessage({
      type: "success",
      text: `Generated BOM for ${selectedPart?.name || `Part ${numericPartId}`}.`,
    });
    setBomStatusText(
      `Showing BOM for ${selectedPart?.name || `Part ${numericPartId}`} from the selected schedule.`,
    );
  }

  function generateSubpartSchedule() {
    setScheduleFormContext("generateSubpart");
    if (!subpartSchedulePartId.trim()) {
      setScheduleFormMessage({
        type: "error",
        text: "Part ID is required for subpart schedule.",
      });
      setResponseText("Please enter subpart/root part id.");
      return;
    }
    if (!subpartScheduleQty || Number(subpartScheduleQty) <= 0) {
      setScheduleFormMessage({
        type: "error",
        text: "Qty must be greater than 0.",
      });
      return;
    }
    setSchedulePrintTitle(
      `Schedule - Subparts of ${subpartSchedulePartId.trim()} - ${subpartScheduleStartDate ? subpartScheduleStartDate.slice(0, 7) : "N/A"}`,
    );
    setSchedulePageMode("results");
    callApi(
      `/api/schedules/subparts/${encodeURIComponent(subpartSchedulePartId.trim())}`,
      {
        method: "POST",
        body: JSON.stringify({
          qty: Number(subpartScheduleQty),
          startDate: subpartScheduleStartDate,
          workingDays: Number(subpartScheduleWorkingDays),
        }),
      },
    );
  }

  function exportExcelToProjectFolder() {
    setScheduleFormContext("export");
    setSchedulePageMode("results");
    callApi("/api/schedules/export");
  }

  async function searchSnapshotsByMonth(target = "schedules") {
    if (target === "parts-schedule") {
      setPartsScheduleFormMessage(emptyMessage);
    }
    setScheduleFormContext("snapshotSearch");
    if (!snapshotMonth.trim()) {
      const message = { type: "error", text: "Month is required (yyyy-MM)." };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
      } else {
        setScheduleFormMessage(message);
      }
      return;
    }
    await fetchSnapshotList(
      `/api/schedules/snapshots?month=${encodeURIComponent(snapshotMonth.trim())}`,
      target,
    );
  }

  async function searchSnapshotsByGeneratedDate(target = "schedules") {
    if (target === "parts-schedule") {
      setPartsScheduleFormMessage(emptyMessage);
    }
    setScheduleFormContext("snapshotSearch");
    if (!snapshotGeneratedDate) {
      const message = { type: "error", text: "Generated date is required." };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
      } else {
        setScheduleFormMessage(message);
      }
      return;
    }
    await fetchSnapshotList(
      `/api/schedules/snapshots?generatedDate=${encodeURIComponent(snapshotGeneratedDate)}`,
      target,
    );
  }

  async function searchSnapshotsByTargetDate(target = "schedules") {
    if (target === "parts-schedule") {
      setPartsScheduleFormMessage(emptyMessage);
    }
    setScheduleFormContext("snapshotSearch");
    if (!snapshotTargetDate) {
      const message = { type: "error", text: "Target date is required." };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
      } else {
        setScheduleFormMessage(message);
      }
      return;
    }
    await fetchSnapshotList(
      `/api/schedules/snapshots/by-target-date?date=${encodeURIComponent(snapshotTargetDate)}`,
      target,
    );
  }

  async function fetchSnapshotList(url, target = "schedules") {
    setLoading(true);
    setScheduleFormMessage({ type: "", text: "" });
    if (target === "parts-schedule") {
      setPartsScheduleFormMessage(emptyMessage);
    }
    try {
      const { status, data: json } = await apiFetch(url);
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json || [];
      const list = Array.isArray(data.content) ? data.content : data;
      setSnapshotResults(Array.isArray(list) ? list : []);
      setSelectedSnapshotId("");
      const message = {
        type: "success",
        text: `Loaded ${Array.isArray(list) ? list.length : 0} snapshot(s).`,
      };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
        setPartsScheduleStatusText(
          `Found ${Array.isArray(list) ? list.length : 0} snapshot(s).`,
        );
      } else {
        setScheduleFormMessage(message);
        setScheduleStatusText(
          `Found ${Array.isArray(list) ? list.length : 0} snapshot(s).`,
        );
      }
      setResponseText(JSON.stringify({ status, data: list }, null, 2));
    } catch (error) {
      const message = {
        type: "error",
        text: "Network error while loading snapshots.",
      };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
      } else {
        setScheduleFormMessage(message);
      }
      setResponseText(`Snapshot search failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function loadSelectedSnapshot(target = "schedules") {
    setScheduleFormContext("snapshotLoad");
    if (!selectedSnapshotId) {
      const message = { type: "error", text: "Select a snapshot first." };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
      } else {
        setScheduleFormMessage(message);
      }
      return;
    }
    const selectedSummary = snapshotResults.find(
      (item) => String(item.id) === String(selectedSnapshotId),
    );
    setLoading(true);
    setScheduleFormMessage({ type: "", text: "" });
    if (target === "parts-schedule") {
      setPartsScheduleFormMessage(emptyMessage);
    }
    try {
      const { status, data: json } = await apiFetch(
        `/api/schedules/snapshots/${encodeURIComponent(selectedSnapshotId)}`,
      );

      const detail =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      const restoredRows = Array.isArray(detail?.scheduleRows)
        ? detail.scheduleRows
        : [];
      const titleFor =
        selectedSummary?.generatedFor ||
        selectedSummary?.partNamesSummary ||
        "Schedule";
      const titleMonth = selectedSummary?.monthKey || "N/A";
      const title = `Schedule - ${titleFor} - ${titleMonth}`;
      const successMessage = {
        type: "success",
        text: "Snapshot loaded successfully.",
      };
      const statusText = `Loaded snapshot ${detail?.id ?? selectedSnapshotId} from ${detail?.generatedAt ?? "selected history"}.`;

      if (target === "parts-schedule") {
        setPartsScheduleRows(restoredRows);
        setPartsSchedulePageMode("results");
        setPartsSchedulePrintTitle(title);
        setPartsScheduleFormMessage(successMessage);
        setPartsScheduleStatusText(statusText);
      } else {
        setScheduleRows(restoredRows);
        setSchedulePageMode("results");
        setScheduleResultSource("snapshot");
        setSchedulePrintTitle(title);
        setScheduleFormMessage(successMessage);
        setScheduleStatusText(statusText);
      }
      setResponseText(JSON.stringify({ status, data: detail }, null, 2));
    } catch (error) {
      const message = {
        type: "error",
        text: "Network error while loading snapshot.",
      };
      if (target === "parts-schedule") {
        setPartsScheduleFormMessage(message);
      } else {
        setScheduleFormMessage(message);
      }
      setResponseText(`Snapshot load failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }

  function printGeneratedSchedule() {
    if (printableSchedule.rows.length === 0) {
      setScheduleFormMessage({
        type: "error",
        text: "Generate a schedule before printing.",
      });
      return;
    }
    document.body.classList.add("printing-schedule");
    window.print();
  }

  function printPartsSchedule() {
    if (printablePartsSchedule.rows.length === 0) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Generate a main-parts schedule before printing.",
      });
      return;
    }
    document.body.classList.add("printing-schedule");
    window.print();
  }

  function printBomReport() {
    if (!bomSummary.hasData) {
      setPartsScheduleFormMessage({
        type: "error",
        text: "Generate a main-parts schedule with BOM data before printing.",
      });
      return;
    }
    document.body.classList.add("printing-schedule");
    window.print();
  }

  // UPDATED loadAllParts TO USE PAGINATION INSTEAD OF /tree
  async function loadAllParts() {
    setPartsResultsMode("roots");
    setPartsFormContext("searchParts");
    setPartsPageMode("results");

    // 1. Clear all search filters so it truly loads "All Parts"
    setSearchText("");
    setSearchBy("all");
    setPartsCompanyCodeFilter("");
    setThicknessSort("none");

    await callPartsApi("/api/parts/roots", 0, partsSize);
  }

  async function runSearch() {
    setPartsResultsMode("search");
    setPartsFormContext("searchParts");
    const term = searchText.trim();
    if (!term) {
      setPartsFormMessage({
        type: "error",
        text: "Enter a search value, or use Load All Parts.",
      });
      return;
    }
    setPartsPageMode("results");
    if (searchBy === "name") {
      await callPartsApi(
        `/api/parts/search/name?name=${encodeURIComponent(term)}`,
        0,
        partsSize,
      );
      return;
    }
    if (searchBy === "thickness") {
      const normalized = normalizeThicknessValue(term);
      await callPartsApi(
        `/api/parts/search?thickness=${encodeURIComponent(normalized)}`,
        0,
        partsSize,
      );
      return;
    }
    if (searchBy === "id") {
      await callPartsApi(
        `/api/parts/${encodeURIComponent(term)}`,
        0,
        partsSize,
      );
      return;
    }
    await callPartsApi("/api/parts", 0, partsSize);
    const lowered = term.toLowerCase();
    const filtered = allParts.filter((p) => {
      return (
        String(p.id).includes(term) ||
        p.name.toLowerCase().includes(lowered) ||
        (p.thickness || "").toLowerCase().includes(lowered)
      );
    });
    setAllParts(filtered);
    setPartsFormMessage({
      type: "success",
      text: `Filtered ${filtered.length} part(s).`,
    });
    setPartResponseText(
      JSON.stringify({ status: 200, count: filtered.length }, null, 2),
    );
  }

  async function submitNewPart() {
    setPartsFormContext("addPart");
    if (!newPartName.trim()) {
      setPartsFormMessage({ type: "error", text: "Part name is required." });
      setPartResponseText("Part name is required.");
      return;
    }
    if (!newPartCompanyCode.trim()) {
      setPartsFormMessage({
        type: "error",
        text: "Company code is required for a new part.",
      });
      setPartResponseText("Company code is required for a new part.");
      return;
    }
    const parsedSubparts = [];
    for (const row of newPartSubparts) {
      const hasAnyInput =
        row.name.trim() || row.thickness.trim() || row.bomQty.trim();
      if (!hasAnyInput) {
        continue;
      }
      if (!row.name.trim()) {
        setPartsFormMessage({
          type: "error",
          text: "Each subpart row must have a name.",
        });
        return;
      }
      const parsedBomQty = parseOptionalPositiveNumber(row.bomQty);
      if (Number.isNaN(parsedBomQty)) {
        setPartsFormMessage({
          type: "error",
          text: "Subpart BOM Qty must be greater than 0.",
        });
        return;
      }
      parsedSubparts.push({
        name: row.name.trim(),
        thickness: normalizeThicknessValue(row.thickness),
        bomQty: parsedBomQty,
      });
    }
    if (newPartDesignFile) {
      if (!isAllowedDesignFileName(newPartDesignFile.name)) {
        setPartsFormMessage({
          type: "error",
          text: "Part design must be .DWG, .DXF or .PDF.",
        });
        return;
      }
    }

    const created = await createPart(
      {
        name: newPartName.trim(),
        companyCode: newPartCompanyCode.trim().toUpperCase(),
        thickness: normalizeThicknessValue(newPartThickness),
        subparts: parsedSubparts,
      },
      newPartParentId.trim(),
    );
    if (created) {
      setNewPartName("");
      setNewPartCompanyCode("BE");
      setNewPartThickness("");
      setNewPartSubparts([createEmptySubpartRow()]);
      if (!newPartDesignFile) {
        setPartsFormMessage({
          type: "success",
          text: "Part added successfully.",
        });
      }
    }
    if (created && created.id && newPartDesignFile) {
      try {
        await uploadDesignForPart(created.id, newPartDesignFile);
        setPartsFormMessage({
          type: "success",
          text: "Part added successfully. Design attached successfully.",
        });
        setNewPartDesignFile(null);
        await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize, {
          preserveNotice: true,
        });
        await refreshPartsCatalog();
      } catch (error) {
        setPartsFormMessage({
          type: "error",
          text: "Part added successfully, but unable to attach design.",
        });
        setPartResponseText(
          `Part created. Design upload failed: ${error.message}`,
        );
      }
    }
  }

  function addNewPartSubpartRow() {
    setNewPartSubparts((prev) => [...prev, createEmptySubpartRow()]);
  }

  function updateNewPartSubpartRow(index, field, value) {
    setNewPartSubparts((prev) =>
      prev.map((row, i) =>
        i === index
          ? {
              ...row,
              [field]: value,
            }
          : row,
      ),
    );
  }

  function removeNewPartSubpartRow(index) {
    setNewPartSubparts((prev) => {
      if (prev.length <= 1) {
        return [createEmptySubpartRow()];
      }
      return prev.filter((_, i) => i !== index);
    });
  }

  async function submitNewSubpart() {
    setPartsFormContext("addSubpart");
    const parentInput = newSubpartParentInput.trim();
    if (!parentInput || !newSubpartName.trim()) {
      setPartsFormMessage({
        type: "error",
        text: "Provide parent (ID or name) and subpart name.",
      });
      setPartResponseText("Provide parent (ID or name) and subpart name.");
      return;
    }

    let resolvedParentId = "";
    if (/^\d+$/u.test(parentInput)) {
      resolvedParentId = parentInput;
    } else {
      const matches = partsCatalog.filter(
        (p) =>
          (p.name || "").trim().toLowerCase() === parentInput.toLowerCase(),
      );
      if (matches.length === 0) {
        setPartsFormMessage({
          type: "error",
          text: "Parent not found. Enter a valid ID or exact name.",
        });
        return;
      }
      if (matches.length > 1) {
        setPartsFormMessage({
          type: "error",
          text: "Parent name is not unique. Please enter parent ID.",
        });
        return;
      }
      resolvedParentId = String(matches[0].id);
    }

    if (newSubpartDesignFile) {
      if (!isAllowedDesignFileName(newSubpartDesignFile.name)) {
        setPartsFormMessage({
          type: "error",
          text: "Subpart design must be .DWG, .DXF or .PDF.",
        });
        return;
      }
    }

    const parsedBomQty = parseOptionalPositiveNumber(newSubpartBomQty);
    if (Number.isNaN(parsedBomQty)) {
      setPartsFormMessage({
        type: "error",
        text: "BOM Qty must be greater than 0.",
      });
      return;
    }

    const created = await createPart(
      {
        name: newSubpartName.trim(),
        thickness: normalizeThicknessValue(newSubpartThickness),
        bomQty: parsedBomQty,
        subparts: [],
      },
      resolvedParentId,
    );
    if (created) {
      setNewSubpartParentInput("");
      setNewSubpartName("");
      setNewSubpartThickness("");
      setNewSubpartBomQty("");
      if (!newSubpartDesignFile) {
        setPartsFormMessage({
          type: "success",
          text: "Subpart added successfully.",
        });
      }
    }
    if (created && created.id && newSubpartDesignFile) {
      try {
        await uploadDesignForPart(created.id, newSubpartDesignFile);
        setPartsFormMessage({
          type: "success",
          text: "Subpart added successfully. Design attached successfully.",
        });
        setNewSubpartDesignFile(null);
        await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize, {
          preserveNotice: true,
        });
        await refreshPartsCatalog();
      } catch (error) {
        setPartsFormMessage({
          type: "error",
          text: "Subpart added successfully, but unable to attach design.",
        });
        setPartResponseText(
          `Subpart created. Design upload failed: ${error.message}`,
        );
      }
    }
  }

  async function deletePart(partIdToDelete) {
    setPartsFormContext("partsTable");
    if (
      !window.confirm(
        `Delete part ID ${partIdToDelete}? This will also remove its subparts.`,
      )
    ) {
      return;
    }
    setPartsLoading(true);
    setPartsFormMessage({ type: "", text: "" });
    try {
      const {
        status,
        text,
        data: json,
      } = await apiFetch(`/api/parts/${partIdToDelete}`, {
        method: "DELETE",
      });
      setPartsFormMessage({
        type: "success",
        text: json?.message || `Part ${partIdToDelete} deleted.`,
      });
      setPartResponseText(
        `status: ${status}\n${json?.message || text || "Deleted"}`,
      );
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
    } catch (error) {
      setPartsFormMessage({
        type: "error",
        text: "Network error while deleting part.",
      });
      setPartResponseText(`Delete failed: ${error.message}`);
    } finally {
      setPartsLoading(false);
    }
  }

  function startEditPart(part) {
    setEditingPart(part);
    setEditName(part.name || "");
    setEditCompanyCode(part.companyCode || "BE");
    setEditThickness(part.thickness || "");
    setEditBomQty(part.bomQty != null ? String(part.bomQty) : "");
    setEditParentId(part.parentId != null ? String(part.parentId) : "");
    setEditDesignFile(null);
  }

  function cancelEditPart() {
    setEditingPart(null);
    setEditName("");
    setEditCompanyCode("BE");
    setEditThickness("");
    setEditBomQty("");
    setEditParentId("");
    setEditDesignFile(null);
  }

  async function saveEditPart() {
    setPartsFormContext("partsTable");
    if (!editingPart) {
      return;
    }
    if (!editName.trim()) {
      setPartsFormMessage({
        type: "error",
        text: "Part name is required for edit.",
      });
      return;
    }
    if (editingPart.parentId == null && !editCompanyCode.trim()) {
      setPartsFormMessage({
        type: "error",
        text: "Company code is required for a root part.",
      });
      return;
    }
    if (editDesignFile) {
      if (!isAllowedDesignFileName(editDesignFile.name)) {
        setPartsFormMessage({
          type: "error",
          text: "Replacement design must be .DWG, .DXF or .PDF.",
        });
        return;
      }
    }

    const parsedBomQty = parseOptionalPositiveNumber(editBomQty);
    if (Number.isNaN(parsedBomQty)) {
      setPartsFormMessage({
        type: "error",
        text: "BOM Qty must be greater than 0.",
      });
      return;
    }

    setPartsLoading(true);
    setPartsFormMessage({ type: "", text: "" });
    try {
      const payload = {
        id: editingPart.id,
        name: editName.trim(),
        companyCode:
          editingPart.parentId == null
            ? editCompanyCode.trim().toUpperCase()
            : editingPart.companyCode,
        thickness: normalizeThicknessValue(editThickness),
        bomQty: parsedBomQty,
        parentId: editParentId.trim() ? Number(editParentId.trim()) : null,
        subparts: [],
      };
      const {
        status,
        text: updateText,
        data: json,
      } = await apiFetch(`/api/parts/${editingPart.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (editDesignFile) {
        await uploadDesignForPart(editingPart.id, editDesignFile);
      }

      setPartsFormMessage({
        type: "success",
        text: json?.message || "Part updated successfully.",
      });
      setPartResponseText(`status: ${status}\n${updateText}`);
      cancelEditPart();
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
    } catch (error) {
      setPartsFormMessage({ type: "error", text: "Failed to update part." });
      setPartResponseText(`Part update failed: ${error.message}`);
    } finally {
      setPartsLoading(false);
    }
  }

  async function deleteDesignForPart(partIdToDeleteDesign) {
    setPartsFormContext("partsTable");
    if (
      !window.confirm(`Delete CAD design for part ID ${partIdToDeleteDesign}?`)
    ) {
      return;
    }
    setPartsLoading(true);
    setPartsFormMessage({ type: "", text: "" });
    try {
      const {
        status,
        text,
        data: json,
      } = await apiFetch(`/api/parts/${partIdToDeleteDesign}/design`, {
        method: "DELETE",
      });
      setPartsFormMessage({
        type: "success",
        text: json?.message || "Design deleted successfully.",
      });
      setPartResponseText(`status: ${status}\n${text}`);
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
    } catch (error) {
      setPartsFormMessage({ type: "error", text: "Failed to delete design." });
      setPartResponseText(`Delete design failed: ${error.message}`);
    } finally {
      setPartsLoading(false);
    }
  }

  async function uploadDesignFile() {
    setPartsFormContext("attachDesign");
    if (!designPartId.trim()) {
      setPartsFormMessage({
        type: "error",
        text: "Select part ID for design upload.",
      });
      return;
    }
    if (!designFile) {
      setPartsFormMessage({
        type: "error",
        text: "Choose a .DWG, .DXF or .PDF file.",
      });
      return;
    }

    if (!isAllowedDesignFileName(designFile.name)) {
      setPartsFormMessage({
        type: "error",
        text: "Only .DWG, .DXF or .PDF files are allowed.",
      });
      return;
    }

    setPartsLoading(true);
    setPartsFormMessage({ type: "", text: "" });
    try {
      const formData = new FormData();
      formData.append("file", designFile);

      const {
        status,
        text,
        data: json,
      } = await apiFetch(
        `/api/parts/${encodeURIComponent(designPartId.trim())}/design`,
        {
          method: "POST",
          body: formData,
        },
      );
      setPartResponseText(`status: ${status}\n${text}`);
      setPartsFormMessage({
        type: "success",
        text: "Design attached successfully.",
      });
      setDesignFile(null);
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize, {
        preserveNotice: true,
      });
      await refreshPartsCatalog();
    } catch (error) {
      setPartsFormMessage({
        type: "error",
        text: "Unable to attach design.",
      });
      setPartResponseText(`Design upload failed: ${error.message}`);
    } finally {
      setPartsLoading(false);
    }
  }

  async function uploadDesignForPart(partIdToUpload, file) {
    const formData = new FormData();
    formData.append("file", file);
    await apiFetch(`/api/parts/${encodeURIComponent(partIdToUpload)}/design`, {
      method: "POST",
      body: formData,
    });
  }

  function startInlineDesignUpload(partIdToUpload) {
    setInlineDesignPartId(partIdToUpload);
    setInlineDesignFile(null);
  }

  function cancelInlineDesignUpload() {
    setInlineDesignPartId(null);
    setInlineDesignFile(null);
  }

  async function submitInlineDesignUpload(partIdToUpload) {
    setPartsFormContext("partsTable");
    if (!inlineDesignFile) {
      setPartsFormMessage({
        type: "error",
        text: "Choose a .DWG, .DXF or .PDF file.",
      });
      return;
    }
    if (!isAllowedDesignFileName(inlineDesignFile.name)) {
      setPartsFormMessage({
        type: "error",
        text: "Only .DWG, .DXF or .PDF files are allowed.",
      });
      return;
    }

    setPartsLoading(true);
    setPartsFormMessage({ type: "", text: "" });
    try {
      await uploadDesignForPart(partIdToUpload, inlineDesignFile);
      setPartsFormMessage({
        type: "success",
        text: "Design uploaded successfully.",
      });
      cancelInlineDesignUpload();
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
    } catch (error) {
      setPartsFormMessage({ type: "error", text: "Design upload failed." });
      setPartResponseText(`Design upload failed: ${error.message}`);
    } finally {
      setPartsLoading(false);
    }
  }

  function openDesign(partIdToOpen, download = false) {
    const url = apiUrl(
      `/api/parts/${partIdToOpen}/design?download=${download ? "true" : "false"}`,
    );
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function openPreview(part, context = "parts") {
    const hasDesign = Boolean(part?.hasDesign);
    const url = apiUrl(`/api/parts/${part.id}/design?download=false`);
    const fileName = part.designOriginalName || `part-${part.id}-design`;
    const lowerFileName = fileName.toLowerCase();
    const isDwg = lowerFileName.endsWith(".dwg");
    const isPdf = lowerFileName.endsWith(".pdf");
    setPreviewPart(part);
    setPreviewContext(context);
    setPreviewFileName(fileName);
    setPreviewIsDwg(hasDesign ? isDwg : false);
    setPreviewDxf(null);
    setPreviewError("");
    setPreviewUploadFile(null);
    setPreviewLoading(hasDesign);
    setPreviewOpen(true);

    if (!hasDesign) {
      setPreviewError("No design is attached yet. Upload one here.");
      return;
    }

    if (isDwg) {
      setPreviewLoading(false);
      setPreviewError(
        "DWG cannot be rendered directly in browser with current stack. Convert to DXF for in-app preview.",
      );
      return;
    }

    if (isPdf) {
      setPreviewLoading(false);
      setPreviewError(
        "PDF preview in this canvas is not supported. Use Download to open the PDF.",
      );
      return;
    }

    try {
      const res = await fetch(url);
      if (!res.ok) {
        const text = await res.text();
        throw new Error(
          text || `Failed to load CAD file (status ${res.status}).`,
        );
      }
      const dxfText = await res.text();
      if (!dxfText || !dxfText.trim()) {
        throw new Error("CAD file is empty.");
      }
      const parser = new DxfParser();
      const parsed = parser.parseSync(dxfText);
      setPreviewDxf(parsed);
    } catch (error) {
      setPreviewError(error.message || "Failed to preview CAD file.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function refreshAfterDesignChange(context = "parts") {
    await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
    await refreshPartsCatalog();
    if (context === "subparts" && subpartsViewerRootId) {
      await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
    }
  }

  async function handlePreviewDesignUpload() {
    if (!previewPart?.id) {
      return;
    }
    if (!previewUploadFile) {
      setPreviewError("Choose a .DWG, .DXF or .PDF file.");
      return;
    }
    if (!isAllowedDesignFileName(previewUploadFile.name)) {
      setPreviewError("Only .DWG, .DXF or .PDF files are allowed.");
      return;
    }

    setPreviewLoading(true);
    setPreviewError("");
    try {
      await uploadDesignForPart(previewPart.id, previewUploadFile);
      await refreshAfterDesignChange(previewContext);
      const refreshedPart =
        previewContext === "subparts" && subpartsViewerRootId
          ? subpartsViewerRows.find((row) => row.id === previewPart.id) ||
            previewPart
          : displayedParts.find((row) => row.id === previewPart.id) ||
            previewPart;
      await openPreview(
        {
          ...refreshedPart,
          hasDesign: true,
          designOriginalName:
            previewUploadFile.name ||
            refreshedPart.designOriginalName ||
            previewFileName,
        },
        previewContext,
      );
    } catch (error) {
      setPreviewLoading(false);
      setPreviewError(error.message || "Design upload failed.");
    }
  }

  async function handlePreviewDesignDelete() {
    if (!previewPart?.id) {
      return;
    }
    if (!window.confirm(`Delete CAD design for part ID ${previewPart.id}?`)) {
      return;
    }

    setPreviewLoading(true);
    setPreviewError("");
    try {
      await apiFetch(`/api/parts/${previewPart.id}/design`, {
        method: "DELETE",
      });
      await refreshAfterDesignChange(previewContext);
      setPreviewPart((current) =>
        current
          ? { ...current, hasDesign: false, designOriginalName: "" }
          : current,
      );
      setPreviewFileName(`part-${previewPart.id}-design`);
      setPreviewIsDwg(false);
      setPreviewDxf(null);
      setPreviewUploadFile(null);
      setPreviewError("No design is attached yet. Upload one here.");
    } catch (error) {
      setPreviewError(error.message || "Failed to delete design.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function loadSubpartsViewer(partId, partName = "") {
    setSubpartsViewerRootId(partId);
    setSubpartsViewerTitle(partName || `Part ${partId ?? ""}`);
    setSubpartsViewerRows([]);
    setSubpartsViewerError("");
    setSubpartsViewerLoading(true);

    try {
      const { data: json } = await apiFetch(
        `/api/parts/${encodeURIComponent(partId)}`,
      );
      const data =
        json?.status === "success" && json.data !== undefined
          ? json.data
          : json;
      const rows = flattenParts(data?.subparts || []);
      setSubpartsViewerRows(rows);
      if (rows.length === 0) {
        setSubpartsViewerError("No associated subparts found for this part.");
      }
    } catch (error) {
      setSubpartsViewerError(
        error.message || "Failed to load associated subparts.",
      );
    } finally {
      setSubpartsViewerLoading(false);
    }
  }

  async function openSubpartsViewer(part) {
    setSubpartsViewerOpen(true);
    setSubpartsEditingId(null);
    setSubpartsEditName("");
    setSubpartsEditThickness("");
    setSubpartsEditBomQty("");
    setSubpartsEditParentId("");
    await loadSubpartsViewer(part?.id, part?.name);
  }

  function startSubpartEdit(part) {
    setSubpartsEditingId(part.id);
    setSubpartsEditName(part.name || "");
    setSubpartsEditThickness(part.thickness || "");
    setSubpartsEditBomQty(
      part.bomQty == null || part.bomQty === "" ? "" : String(part.bomQty),
    );
    setSubpartsEditParentId(
      part.parentId == null || part.parentId === ""
        ? ""
        : String(part.parentId),
    );
    setSubpartsViewerError("");
  }

  function cancelSubpartEdit() {
    setSubpartsEditingId(null);
    setSubpartsEditName("");
    setSubpartsEditThickness("");
    setSubpartsEditBomQty("");
    setSubpartsEditParentId("");
  }

  async function saveSubpartEdit() {
    if (!subpartsEditingId) {
      return;
    }
    if (!subpartsEditName.trim()) {
      setSubpartsViewerError("Subpart name is required.");
      return;
    }

    const parsedBomQty = parseOptionalPositiveNumber(subpartsEditBomQty);
    if (Number.isNaN(parsedBomQty)) {
      setSubpartsViewerError("BOM Qty must be greater than 0.");
      return;
    }

    setSubpartsViewerLoading(true);
    setSubpartsViewerError("");
    try {
      await apiFetch(`/api/parts/${subpartsEditingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: subpartsEditingId,
          name: subpartsEditName.trim(),
          thickness: normalizeThicknessValue(subpartsEditThickness),
          bomQty: parsedBomQty,
          parentId: subpartsEditParentId.trim()
            ? Number(subpartsEditParentId.trim())
            : null,
          subparts: [],
        }),
      });
      cancelSubpartEdit();
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
      if (subpartsViewerRootId) {
        await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
      }
    } catch (error) {
      setSubpartsViewerError(error.message || "Failed to update subpart.");
    } finally {
      setSubpartsViewerLoading(false);
    }
  }

  function startSubpartDesignUpload(partId) {
    setSubpartsDesignPartId(partId);
    setSubpartsDesignFile(null);
    setSubpartsViewerError("");
  }

  function cancelSubpartDesignUpload() {
    setSubpartsDesignPartId(null);
    setSubpartsDesignFile(null);
  }

  async function submitSubpartDesignUpload(partId) {
    if (!subpartsDesignFile) {
      setSubpartsViewerError("Choose a .DWG, .DXF or .PDF file.");
      return;
    }
    if (!isAllowedDesignFileName(subpartsDesignFile.name)) {
      setSubpartsViewerError("Only .DWG, .DXF or .PDF files are allowed.");
      return;
    }

    setSubpartsViewerLoading(true);
    setSubpartsViewerError("");
    try {
      await uploadDesignForPart(partId, subpartsDesignFile);
      cancelSubpartDesignUpload();
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
      if (subpartsViewerRootId) {
        await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
      }
    } catch (error) {
      setSubpartsViewerError(error.message || "Design upload failed.");
    } finally {
      setSubpartsViewerLoading(false);
    }
  }

  async function deleteSubpartDesign(partId) {
    if (!window.confirm(`Delete CAD design for subpart ID ${partId}?`)) {
      return;
    }
    setSubpartsViewerLoading(true);
    setSubpartsViewerError("");
    try {
      await apiFetch(`/api/parts/${partId}/design`, {
        method: "DELETE",
      });
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
      if (subpartsViewerRootId) {
        await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
      }
    } catch (error) {
      setSubpartsViewerError(error.message || "Failed to delete design.");
    } finally {
      setSubpartsViewerLoading(false);
    }
  }

  async function deleteSubpart(partId) {
    if (!window.confirm(`Delete subpart ID ${partId}?`)) {
      return;
    }
    setSubpartsViewerLoading(true);
    setSubpartsViewerError("");
    try {
      await apiFetch(`/api/parts/${partId}`, {
        method: "DELETE",
      });
      cancelSubpartEdit();
      cancelSubpartDesignUpload();
      await callPartsApi(getCurrentPartsListUrl(), partsPage, partsSize);
      await refreshPartsCatalog();
      if (subpartsViewerRootId) {
        await loadSubpartsViewer(subpartsViewerRootId, subpartsViewerTitle);
      }
    } catch (error) {
      setSubpartsViewerError(error.message || "Failed to delete subpart.");
    } finally {
      setSubpartsViewerLoading(false);
    }
  }

  function closePreview() {
    setPreviewOpen(false);
    setPreviewPart(null);
    setPreviewContext("parts");
    setPreviewFileName("");
    setPreviewIsDwg(false);
    setPreviewLoading(false);
    setPreviewError("");
    setPreviewDxf(null);
    setPreviewUploadFile(null);
  }

  function closeSubpartsViewer() {
    setSubpartsViewerOpen(false);
    setSubpartsViewerRootId(null);
    setSubpartsViewerTitle("");
    setSubpartsViewerRows([]);
    setSubpartsViewerLoading(false);
    setSubpartsViewerError("");
    cancelSubpartEdit();
    cancelSubpartDesignUpload();
  }

  useEffect(() => {
    if (
      !previewOpen ||
      previewIsDwg ||
      !previewDxf ||
      !previewCanvasRef.current
    ) {
      return;
    }

    const host = previewCanvasRef.current;
    host.innerHTML = "";

    const width = Math.max(360, host.clientWidth || 900);
    const height = Math.max(360, host.clientHeight || 620);

    try {
      previewViewerRef.current = new Viewer(previewDxf, host, width, height);
    } catch (error) {
      setPreviewError(error.message || "Unable to render DXF preview.");
    }

    return () => {
      host.innerHTML = "";
      previewViewerRef.current = null;
    };
  }, [previewOpen, previewIsDwg, previewDxf]);

  useEffect(() => {
    if (!previewOpen || previewIsDwg) {
      return;
    }
    const onResize = () => {
      if (
        !previewCanvasRef.current ||
        !previewViewerRef.current ||
        typeof previewViewerRef.current.resize !== "function"
      ) {
        return;
      }
      const host = previewCanvasRef.current;
      const width = Math.max(360, host.clientWidth || 900);
      const height = Math.max(360, host.clientHeight || 620);
      previewViewerRef.current.resize(width, height);
      if (typeof previewViewerRef.current.render === "function") {
        previewViewerRef.current.render();
      }
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, [previewOpen, previewIsDwg]);

  const displayedParts = useMemo(() => {
    const list = [...allParts];
    if (thicknessSort === "asc") {
      list.sort((a, b) =>
        (a.thickness || "").localeCompare(b.thickness || "", undefined, {
          sensitivity: "base",
        }),
      );
    } else if (thicknessSort === "desc") {
      list.sort((a, b) =>
        (b.thickness || "").localeCompare(a.thickness || "", undefined, {
          sensitivity: "base",
        }),
      );
    }
    return list;
  }, [allParts, thicknessSort]);

  useEffect(() => {
    refreshPartsCatalog();
    loadMonitoringOverview({ silent: true });
    searchMonitoringSnapshotsByMonth();
  }, []);

  useEffect(() => {
    if (!monitoringSelectedSnapshotId) {
      setMonitoringSelectedPartId("");
      return;
    }
    if (
      String(monitoringData?.snapshotId || "") ===
      String(monitoringSelectedSnapshotId)
    ) {
      return;
    }
    setMonitoringSelectedPartId("");
    setMonitoringData({
      snapshotId: null,
      generatedDate: "",
      generatedAt: "",
      generatedFor: "",
      totalRows: 0,
      parts: [],
      days: [],
    });
    loadMonitoringOverview({
      snapshotId: monitoringSelectedSnapshotId,
      silent: true,
    });
  }, [monitoringSelectedSnapshotId]);

  useEffect(() => {
    const validIds = new Set(rootParts.map((part) => Number(part.id)));
    setPartsScheduleSelectedPartIds((prev) =>
      prev.filter((id) => validIds.has(Number(id))),
    );
    setPartsScheduleQtyByPartId((prev) => {
      const next = {};
      for (const [key, value] of Object.entries(prev)) {
        if (validIds.has(Number(key))) {
          next[key] = value;
        }
      }
      return next;
    });
  }, [rootParts]);

  useEffect(() => {
    const path = location.pathname.replace(/\/+$/u, "") || "/";
    if (path === "/") {
      navigate("/monitoring", { replace: true });
      return;
    }
    const isKnownRoute =
      /(^|\/)monitoring(?:\/|$)/u.test(path) ||
      /(^|\/)parts(?:\/|$)/u.test(path) ||
      /(^|\/)parts-schedule(?:\/|$)/u.test(path) ||
      /(^|\/)bom(?:\/|$)/u.test(path);
    if (!isKnownRoute) {
      navigate("/monitoring", { replace: true });
    }
  }, [location.pathname, navigate]);

  function goToTab(tab) {
    const pathByTab = {
      monitoring: "/monitoring",
      "parts-schedule": "/parts-schedule",
      bom: "/bom",
      parts: "/parts",
    };
    navigate(pathByTab[tab] || "/monitoring");
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          Planner<span>.app</span>
        </div>
        <div className="nav">
          <button
            className={activeTab === "monitoring" ? "nav-btn active" : "nav-btn"}
            onClick={() => goToTab("monitoring")}
          >
            Monitoring
          </button>
          <button
            className={
              activeTab === "parts-schedule" ? "nav-btn active" : "nav-btn"
            }
            onClick={() => goToTab("parts-schedule")}
          >
            Parts Schedule
          </button>
          <button
            className={activeTab === "bom" ? "nav-btn active" : "nav-btn"}
            onClick={() => goToTab("bom")}
          >
            BOM
          </button>
          <button
            className={activeTab === "parts" ? "nav-btn active" : "nav-btn"}
            onClick={() => goToTab("parts")}
          >
            Parts
          </button>
        </div>
        <div className="status-dot" title="Connected" />
      </header>

      <div className="main">
        <aside className="sidebar">
          <div className="sidebar-section">Workspace</div>
          <div
            className={
              activeTab === "monitoring"
                ? "sidebar-item active"
                : "sidebar-item"
            }
            onClick={() => goToTab("monitoring")}
            role="button"
            tabIndex={0}
          >
            <span className="ico">◷</span>
            <span>Monitoring</span>
          </div>
          <div
            className={
              activeTab === "parts-schedule"
                ? "sidebar-item active"
                : "sidebar-item"
            }
            onClick={() => goToTab("parts-schedule")}
            role="button"
            tabIndex={0}
          >
            <span className="ico">▦</span>
            <span>Schedule</span>
          </div>
          <div
            className={activeTab === "bom" ? "sidebar-item active" : "sidebar-item"}
            onClick={() => goToTab("bom")}
            role="button"
            tabIndex={0}
          >
            <span className="ico">≡</span>
            <span>BOM</span>
          </div>
          <div
            className={
              activeTab === "parts" ? "sidebar-item active" : "sidebar-item"
            }
            onClick={() => goToTab("parts")}
            role="button"
            tabIndex={0}
          >
            <span className="ico">⬚</span>
            <span>Parts</span>
            <span className="sidebar-badge">{partsCatalog.length}</span>
          </div>
        </aside>

        <main className="content">
          <div className="page visible">
            <div className="page-header">
              <div>
                <div className="page-title">
                  {activeTab === "monitoring"
                    ? "Monitoring"
                    : activeTab === "parts-schedule"
                      ? "Parts Schedule"
                      : activeTab === "bom"
                        ? "BOM"
                        : "Parts"}
                </div>
                <div className="page-sub">
                  {activeTab === "monitoring"
                    ? "Track progress and update completed quantities."
                    : activeTab === "parts-schedule"
                      ? "Generate daily schedules and manage snapshots."
                      : activeTab === "bom"
                        ? "Inspect BOM reports for selected schedules."
                        : "Manage parts catalog and CAD design files."}
                </div>
              </div>
            </div>

            <div className="kpi-row">
              <div className="kpi">
                <div className="kpi-label">Parts</div>
                <div className="kpi-value">{partsCatalog.length}</div>
              </div>
              <div className="kpi">
                <div className="kpi-label">Thickness Options</div>
                <div className="kpi-value">{availableThicknesses.length}</div>
              </div>
            </div>

            <MonitoringSection
              activeTab={activeTab}
              loading={monitoringLoading}
              message={monitoringMessage}
              monitoringData={monitoringData}
              snapshotMonth={monitoringSnapshotMonth}
              setSnapshotMonth={setMonitoringSnapshotMonth}
              monthOptions={monitoringMonthOptions}
              snapshotResults={monitoringSnapshotResults}
              selectedSnapshotId={monitoringSelectedSnapshotId}
              setSelectedSnapshotId={setMonitoringSelectedSnapshotId}
              searchSnapshotsByMonth={searchMonitoringSnapshotsByMonth}
              loadSelectedSnapshot={loadMonitoringSnapshot}
              selectedPartId={monitoringSelectedPartId}
              setSelectedPartId={setMonitoringSelectedPartId}
              updateCompletedQty={updateMonitoringCompletedQty}
              refreshMonitoring={() =>
                loadMonitoringOverview({
                  snapshotId: monitoringSelectedSnapshotId || null,
                })
              }
            />

            <PartsScheduleSection
              activeTab={activeTab}
              loading={loading}
              formMessage={partsScheduleFormMessage}
              formContext={partsScheduleFormContext}
              pageMode={partsSchedulePageMode}
              setPageMode={setPartsSchedulePageMode}
              statusText={partsScheduleStatusText}
              parentParts={rootParts}
              partsById={partsById}
              selectedPartIds={partsScheduleSelectedPartIds}
              setSelectedPartIds={setPartsScheduleSelectedPartIds}
              qtyByPartId={partsScheduleQtyByPartId}
              setQtyByPartId={setPartsScheduleQtyByPartId}
              startDate={partsScheduleStartDate}
              setStartDate={setPartsScheduleStartDate}
              workingDays={partsScheduleWorkingDays}
              setWorkingDays={setPartsScheduleWorkingDays}
              generatePartsSchedule={generatePartsSchedule}
              printableSchedule={printablePartsSchedule}
              formatSchedulePrintQty={formatSchedulePrintQty}
              printPartsSchedule={printPartsSchedule}
              printTitle={partsSchedulePrintTitle}
              snapshotMonth={partsScheduleSnapshotMonth}
              setSnapshotMonth={setPartsScheduleSnapshotMonth}
              snapshotGeneratedDate={partsScheduleSnapshotGeneratedDate}
              setSnapshotGeneratedDate={setPartsScheduleSnapshotGeneratedDate}
              snapshotTargetDate={partsScheduleSnapshotTargetDate}
              setSnapshotTargetDate={setPartsScheduleSnapshotTargetDate}
              snapshotResults={partsScheduleSnapshotResults}
              selectedSnapshotId={partsScheduleSelectedSnapshotId}
              setSelectedSnapshotId={setPartsScheduleSelectedSnapshotId}
              searchSnapshotsByMonth={searchPartsScheduleSnapshotsByMonth}
              searchSnapshotsByGeneratedDate={
                searchPartsScheduleSnapshotsByGeneratedDate
              }
              searchSnapshotsByTargetDate={searchPartsScheduleSnapshotsByTargetDate}
              loadSelectedSnapshot={loadPartsScheduleSnapshot}
            />

            <BomSection
              activeTab={activeTab}
              loading={loading}
              formMessage={bomFormMessage}
              snapshotMonth={bomSnapshotMonth}
              setSnapshotMonth={setBomSnapshotMonth}
              snapshotGeneratedDate={bomSnapshotGeneratedDate}
              setSnapshotGeneratedDate={setBomSnapshotGeneratedDate}
              snapshotResults={bomSnapshotResults}
              selectedSnapshotId={bomSelectedSnapshotId}
              setSelectedSnapshotId={setBomSelectedSnapshotId}
              searchSnapshotsByMonth={searchBomSnapshotsByMonth}
              searchSnapshotsByGeneratedDate={searchBomSnapshotsByGeneratedDate}
              loadSelectedSnapshot={loadBomSnapshot}
              availableParts={bomAvailableParts}
              selectedPartId={bomSelectedPartId}
              setSelectedPartId={setBomSelectedPartId}
              generateBom={generateBomForSelectedPart}
              hasGeneratedBom={bomGeneratedPartId != null}
              selectedScheduleTitle={bomSelectedScheduleTitle}
              parentGroups={bomSummary.parentGroups}
              overallItems={bomSummary.overallItems}
              hasData={bomSummary.hasData}
              formatQty={formatSchedulePrintQty}
              printBomReport={printBomReport}
              printTitle={bomSelectedScheduleTitle || "BOM Report"}
            />

            <PartsSection
              activeTab={activeTab}
              partsFormMessage={partsFormMessage}
              partsFormContext={partsFormContext}
              partsPageMode={partsPageMode}
              setPartsPageMode={setPartsPageMode}
              loadAllParts={loadAllParts}
              partsLoading={partsLoading}
              displayedParts={displayedParts}
              editingPart={editingPart}
              editName={editName}
              setEditName={setEditName}
              editCompanyCode={editCompanyCode}
              setEditCompanyCode={setEditCompanyCode}
              editThickness={editThickness}
              setEditThickness={setEditThickness}
              editBomQty={editBomQty}
              setEditBomQty={setEditBomQty}
              editParentId={editParentId}
              setEditParentId={setEditParentId}
              setEditDesignFile={setEditDesignFile}
              openPreview={openPreview}
              openDesign={openDesign}
              deleteDesignForPart={deleteDesignForPart}
              inlineDesignPartId={inlineDesignPartId}
              setInlineDesignFile={setInlineDesignFile}
              submitInlineDesignUpload={submitInlineDesignUpload}
              cancelInlineDesignUpload={cancelInlineDesignUpload}
              startInlineDesignUpload={startInlineDesignUpload}
              changePartsPage={changePartsPage}
              partsPage={partsPage}
              partsTotalPages={partsTotalPages}
              saveEditPart={saveEditPart}
              cancelEditPart={cancelEditPart}
              startEditPart={startEditPart}
              deletePart={deletePart}
              openSubpartsViewer={openSubpartsViewer}
              partResponseText={partResponseText}
              searchBy={searchBy}
              setSearchBy={setSearchBy}
              searchText={searchText}
              setSearchText={setSearchText}
              partsCompanyCodeFilter={partsCompanyCodeFilter}
              setPartsCompanyCodeFilter={setPartsCompanyCodeFilter}
              availableCompanyCodes={availableCompanyCodes}
              thicknessSort={thicknessSort}
              setThicknessSort={setThicknessSort}
              runSearch={runSearch}
              newPartName={newPartName}
              setNewPartName={setNewPartName}
              newPartCompanyCode={newPartCompanyCode}
              setNewPartCompanyCode={setNewPartCompanyCode}
              newPartThickness={newPartThickness}
              setNewPartThickness={setNewPartThickness}
              newPartParentId={newPartParentId}
              setNewPartParentId={setNewPartParentId}
              newPartDesignFile={newPartDesignFile}
              setNewPartDesignFile={setNewPartDesignFile}
              newPartSubpartsJson={newPartSubpartsJson}
              setNewPartSubpartsJson={setNewPartSubpartsJson}
              newPartSubparts={newPartSubparts}
              addNewPartSubpartRow={addNewPartSubpartRow}
              updateNewPartSubpartRow={updateNewPartSubpartRow}
              removeNewPartSubpartRow={removeNewPartSubpartRow}
              submitNewPart={submitNewPart}
              newSubpartParentInput={newSubpartParentInput}
              setNewSubpartParentInput={setNewSubpartParentInput}
              newSubpartName={newSubpartName}
              setNewSubpartName={setNewSubpartName}
              newSubpartThickness={newSubpartThickness}
              setNewSubpartThickness={setNewSubpartThickness}
              newSubpartBomQty={newSubpartBomQty}
              setNewSubpartBomQty={setNewSubpartBomQty}
              newSubpartDesignFile={newSubpartDesignFile}
              setNewSubpartDesignFile={setNewSubpartDesignFile}
              submitNewSubpart={submitNewSubpart}
              designPartId={designPartId}
              setDesignPartId={setDesignPartId}
              designPartOptions={designPartOptions}
              designFile={designFile}
              setDesignFile={setDesignFile}
              uploadDesignFile={uploadDesignFile}
            />
          </div>
        </main>
      </div>

      {previewOpen && (
        <div
          className="modalBackdrop"
          onClick={closePreview}
          style={{ zIndex: 1100 }}
        >
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <div className="modalHeader">
              <h3>CAD Preview</h3>
              <button className="secondary" onClick={closePreview}>
                Close
              </button>
            </div>
            {previewPart && (
              <div className="previewActions">
                <div className="previewPrimaryActions">
                  <button
                    className="secondary"
                    onClick={() => openDesign(previewPart.id, true)}
                    disabled={previewLoading || !previewPart.hasDesign}
                  >
                    Download
                  </button>
                  <button
                    className="secondary"
                    onClick={handlePreviewDesignDelete}
                    disabled={previewLoading || !previewPart.hasDesign}
                  >
                    Delete Design
                  </button>
                </div>
                <div className="previewUploadActions">
                  <input
                    type="file"
                    accept=".dwg,.dxf,.pdf"
                    onChange={(e) =>
                      setPreviewUploadFile(
                        e.target.files && e.target.files[0]
                          ? e.target.files[0]
                          : null,
                      )
                    }
                  />
                  <button
                    onClick={handlePreviewDesignUpload}
                    disabled={previewLoading}
                  >
                    {previewPart.hasDesign ? "Update Design" : "Upload Design"}
                  </button>
                </div>
              </div>
            )}
            <p className="modalMeta">{previewFileName}</p>
            {previewIsDwg && (
              <p className="modalHint">
                DWG preview in browser is not directly supported here yet.
                Please upload DXF for in-app rendering.
              </p>
            )}
            {previewLoading && (
              <p className="modalHint">Loading CAD preview...</p>
            )}
            {previewError && <p className="previewFallback">{previewError}</p>}
            <div className="previewCanvasHost" ref={previewCanvasRef}>
              {!previewLoading && !previewError && previewIsDwg && (
                <p className="previewFallback">
                  DWG file loaded. Convert to DXF to preview inside this page.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {subpartsViewerOpen && (
        <div className="modalBackdrop" onClick={closeSubpartsViewer}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <div className="modalHeader">
              <h3>Associated Subparts</h3>
              <button className="secondary" onClick={closeSubpartsViewer}>
                Close
              </button>
            </div>
            <p className="modalMeta">{subpartsViewerTitle}</p>
            {subpartsViewerLoading && (
              <p className="modalHint">Loading associated subparts...</p>
            )}
            {!subpartsViewerLoading && subpartsViewerError && (
              <p className="previewFallback">{subpartsViewerError}</p>
            )}
            {!subpartsViewerLoading &&
              !subpartsViewerError &&
              subpartsViewerRows.length > 0 && (
                <div className="tableWrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Part Code</th>
                        <th>Thickness</th>
                        <th>BOM Qty</th>
                        <th>Parent ID</th>
                        <th>Level</th>
                        <th>Design</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subpartsViewerRows.map((part) => {
                        const isEditingSubpart = subpartsEditingId === part.id;
                        return (
                          <tr key={`${part.id}-${part.level}`}>
                            <td>{part.id}</td>
                            <td>
                              {isEditingSubpart ? (
                                <input
                                  value={subpartsEditName}
                                  onChange={(e) =>
                                    setSubpartsEditName(e.target.value)
                                  }
                                />
                              ) : (
                                `${"  ".repeat(part.level || 0)}${part.name}`
                              )}
                            </td>
                            <td>{part.partNumber || "-"}</td>
                            <td>
                              {isEditingSubpart ? (
                                <input
                                  value={subpartsEditThickness}
                                  onChange={(e) =>
                                    setSubpartsEditThickness(e.target.value)
                                  }
                                  placeholder="10mm"
                                />
                              ) : (
                                part.thickness || "-"
                              )}
                            </td>
                            <td>
                              {isEditingSubpart ? (
                                <input
                                  type="number"
                                  min="0.001"
                                  step="0.001"
                                  value={subpartsEditBomQty}
                                  onChange={(e) =>
                                    setSubpartsEditBomQty(e.target.value)
                                  }
                                  placeholder={
                                    part.parentId != null ? "1" : "optional"
                                  }
                                />
                              ) : (
                                (part.bomQty ?? "-")
                              )}
                            </td>
                            <td>
                              {isEditingSubpart ? (
                                <input
                                  value={subpartsEditParentId}
                                  onChange={(e) =>
                                    setSubpartsEditParentId(e.target.value)
                                  }
                                  placeholder="blank for root"
                                />
                              ) : (
                                (part.parentId ?? "-")
                              )}
                            </td>
                            <td>{part.level ?? "-"}</td>
                            <td>
                              <button
                                className="secondary"
                                onClick={() => openPreview(part, "subparts")}
                                disabled={subpartsViewerLoading}
                              >
                                View
                              </button>
                            </td>
                            <td>
                              <div className="actions">
                                {isEditingSubpart ? (
                                  <>
                                    <button
                                      onClick={saveSubpartEdit}
                                      disabled={subpartsViewerLoading}
                                    >
                                      {subpartsViewerLoading
                                        ? "Saving..."
                                        : "Save"}
                                    </button>
                                    <button
                                      className="secondary"
                                      onClick={cancelSubpartEdit}
                                      disabled={subpartsViewerLoading}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      className="secondary"
                                      onClick={() => startSubpartEdit(part)}
                                      disabled={subpartsViewerLoading}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="danger"
                                      onClick={() => deleteSubpart(part.id)}
                                      disabled={subpartsViewerLoading}
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
