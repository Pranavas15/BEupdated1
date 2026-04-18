export function normalizeThicknessValue(value) {
  const raw = (value || "").trim();
  if (!raw) return "";
  if (/^\d+(\.\d+)?$/u.test(raw)) return `${raw}mm`;
  if (/^\d+(\.\d+)?\s*mm$/iu.test(raw))
    return raw.replace(/\s+/g, "").toLowerCase();
  return raw;
}

export function formatSchedulePrintDate(value) {
  if (!value) return "-";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatSchedulePrintDay(value) {
  if (!value) return "-";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(date);
}

export function formatSchedulePrintQty(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(numeric);
}

export function parseOptionalPositiveNumber(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric <= 0) return NaN;
  return numeric;
}

export function isAllowedDesignFileName(fileName) {
  if (!fileName) return false;
  const lower = fileName.toLowerCase();
  return (
    lower.endsWith(".dwg") || lower.endsWith(".dxf") || lower.endsWith(".pdf")
  );
}

export function createEmptySubpartRow() {
  return { name: "", thickness: "", bomQty: "" };
}

export function flattenParts(parts, level = 0, bucket = []) {
  for (const part of parts || []) {
    bucket.push({
      id: part.id,
      name: part.name || "",
      partNumber: part.partNumber || "",
      companyCode: part.companyCode || "",
      thickness: part.thickness || "",
      bomQty: part.bomQty ?? null,
      parentId: part.parentId ?? null,
      hasDesign: Boolean(part.hasDesign),
      designOriginalName: part.designOriginalName || "",
      designContentType: part.designContentType || "",
      designSize: part.designSize ?? null,
      designUploadedAt: part.designUploadedAt || "",
      level,
    });
    if (part.subparts && part.subparts.length > 0)
      flattenParts(part.subparts, level + 1, bucket);
  }
  return bucket;
}
