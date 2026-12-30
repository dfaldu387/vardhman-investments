/**
 * Indian-market number formatting.
 *
 * Every monetary, percentage and XIRR figure in the product goes through here
 * so precision, grouping and sign conventions stay identical across screens.
 * Render the output inside an element carrying the `num` class (tabular-nums)
 * so digits align down a column.
 */

const LAKH = 100_000;
const CRORE = 10_000_000;

const inrFull = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrPrecise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const decimal = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const units = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

/** ₹52,84,300 — full rupee amount with Indian digit grouping. */
export function formatINR(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return inrFull.format(value);
}

/** ₹52,84,300.00 — used where paise matter (statements, tables). */
export function formatINRPrecise(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return inrPrecise.format(value);
}

/**
 * ₹5.28 Cr / ₹52.84 L / ₹8,400 — the lakh–crore convention Indian investors
 * read KPI figures in. `unit` is returned separately so the UI can set it in a
 * smaller weight beside the value.
 */
export function formatINRCompact(value: number | null | undefined): {
  value: string;
  unit: "Cr" | "L" | "" ;
  full: string;
} {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { value: "—", unit: "", full: "—" };
  }

  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (abs >= CRORE) {
    return {
      value: `${sign}₹${decimal.format(abs / CRORE)}`,
      unit: "Cr",
      full: inrFull.format(value),
    };
  }
  if (abs >= LAKH) {
    return {
      value: `${sign}₹${decimal.format(abs / LAKH)}`,
      unit: "L",
      full: inrFull.format(value),
    };
  }
  return { value: inrFull.format(value), unit: "", full: inrFull.format(value) };
}

/** One-line compact amount, e.g. for chart tooltips. */
export function formatINRCompactLabel(value: number | null | undefined): string {
  const { value: v, unit } = formatINRCompact(value);
  return unit ? `${v} ${unit}` : v;
}

/** +18.42% — signed, two decimals. */
export function formatPercent(
  value: number | null | undefined,
  opts: { signed?: boolean } = {},
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const sign = opts.signed && value > 0 ? "+" : "";
  return `${sign}${decimal.format(value)}%`;
}

/** 7.68% — a coupon rate, never signed. */
export const formatRate = (value: number | null | undefined) => formatPercent(value);

/** 12,486.512 — mutual fund units carry three decimals by convention. */
export function formatUnits(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return units.format(value);
}

/** Absolute and percentage gain of current value over the amount invested. */
export function computeReturns(invested: number, current: number) {
  const absolute = current - invested;
  const percent = invested > 0 ? (absolute / invested) * 100 : null;
  return {
    absolute,
    percent,
    direction: absolute > 0 ? ("gain" as const) : absolute < 0 ? ("loss" as const) : ("flat" as const),
  };
}

/** 15 Jul 2031 */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Whole years and months remaining until a bond matures. */
export function timeToMaturity(maturity: string): string {
  const end = new Date(maturity);
  const now = new Date();
  if (Number.isNaN(end.getTime())) return "—";
  if (end <= now) return "Matured";

  let months =
    (end.getUTCFullYear() - now.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - now.getUTCMonth());
  if (end.getUTCDate() < now.getUTCDate()) months -= 1;

  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (years <= 0) return `${rem} mo`;
  if (rem === 0) return `${years} yr`;
  return `${years} yr ${rem} mo`;
}

/** The Indian financial year (April–March) a date falls in. */
export function financialYearOf(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const start = date.getUTCMonth() >= 3 ? year : year - 1;
  return `FY ${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Descending list of financial years for a report filter. */
export function financialYearOptions(count = 5, from: Date = new Date()): string[] {
  const current = financialYearOf(from);
  const startYear = Number(current.slice(3, 7));
  return Array.from({ length: count }, (_, i) => {
    const s = startYear - i;
    return `FY ${s}-${String((s + 1) % 100).padStart(2, "0")}`;
  });
}

/** AM → initials for avatars. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** 1.2 MB — human file size for the document library. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
