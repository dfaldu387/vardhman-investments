"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, FileText, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ActiveFilters,
  FilterGroup,
  FilterRow,
  FilterSelect,
  ResultCount,
  SearchField,
  type ActiveFilter,
} from "@/components/ui/filter-bar";
import { getReportDownloadUrlAction } from "@/server/actions/reports";
import { formatBytes, formatDate } from "@/lib/format";
import { REPORT_CATEGORY_LABELS, type ReportCategoryKey } from "@/lib/validations";
import type { ClientReport } from "@/types/database";

const ALL = "__all__";

interface ReportsSectionProps {
  reports: ClientReport[];
  canDownload: boolean;
  /** Compact: no filter row, newest few only — used on the portfolio page. */
  variant?: "full" | "compact";
  limit?: number;
}

function ReportRow({
  report,
  canDownload,
  busy,
  onDownload,
}: {
  report: ClientReport;
  canDownload: boolean;
  busy: boolean;
  onDownload: (report: ClientReport) => void;
}) {
  return (
    <li className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-secondary/40 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground"
        >
          <FileText className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[0.875rem] font-medium leading-tight">
            {report.title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.6875rem] text-muted-foreground">
            <Badge variant={report.category === "returns" ? "info" : "outline"}>
              {REPORT_CATEGORY_LABELS[report.category]}
            </Badge>
            <Badge variant="outline" className="num">
              {report.financial_year}
            </Badge>
            <span className="num">Published {formatDate(report.created_at)}</span>
            {report.file_size ? (
              <>
                <span aria-hidden>·</span>
                <span className="num">{formatBytes(report.file_size)}</span>
              </>
            ) : null}
          </p>
          {report.note ? (
            <p className="mt-1.5 text-[0.75rem] leading-relaxed text-muted-foreground">
              {report.note}
            </p>
          ) : null}
        </div>
      </div>

      {canDownload ? (
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0 self-start transition-transform active:scale-95 sm:self-auto"
          onClick={() => onDownload(report)}
          disabled={busy}
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Preparing…
            </>
          ) : (
            <>
              <Download className="size-4" aria-hidden />
              Download
            </>
          )}
        </Button>
      ) : (
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            {/* A disabled button takes no pointer events, so the tooltip is
                anchored to a wrapper instead. */}
            <span className="shrink-0 self-start sm:self-auto">
              <Button variant="secondary" size="sm" disabled>
                <Lock className="size-4" aria-hidden />
                Locked
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>
            Report downloads are disabled on your account. Your relationship manager
            can turn them on.
          </TooltipContent>
        </Tooltip>
      )}
    </li>
  );
}

export function ReportsSection({
  reports,
  canDownload,
  variant = "full",
  limit,
}: ReportsSectionProps) {
  const [query, setQuery] = React.useState("");
  const [year, setYear] = React.useState(ALL);
  const [category, setCategory] = React.useState(ALL);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Only offer years and types that actually have documents.
  const yearOptions = React.useMemo(
    () => [
      { value: ALL, label: "All years" },
      ...[...new Set(reports.map((r) => r.financial_year))]
        .sort((a, b) => b.localeCompare(a))
        .map((fy) => ({ value: fy, label: fy })),
    ],
    [reports],
  );

  const categoryOptions = React.useMemo(() => {
    const present = [...new Set(reports.map((r) => r.category))] as ReportCategoryKey[];
    return [
      { value: ALL, label: "All types" },
      ...present.map((key) => ({ value: key, label: REPORT_CATEGORY_LABELS[key] })),
    ];
  }, [reports]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (needle && ![r.title, r.note ?? ""].some((f) => f.toLowerCase().includes(needle)))
        return false;
      if (year !== ALL && r.financial_year !== year) return false;
      if (category !== ALL && r.category !== category) return false;
      return true;
    });
  }, [reports, query, year, category]);

  const visible = limit ? filtered.slice(0, limit) : filtered;

  const activeFilters: ActiveFilter[] = [];
  if (query.trim())
    activeFilters.push({ key: "q", label: `“${query.trim()}”`, onClear: () => setQuery("") });
  if (year !== ALL)
    activeFilters.push({ key: "y", label: year, onClear: () => setYear(ALL) });
  if (category !== ALL)
    activeFilters.push({
      key: "c",
      label: categoryOptions.find((o) => o.value === category)?.label ?? "Type",
      onClear: () => setCategory(ALL),
    });

  function clearAll() {
    setQuery("");
    setYear(ALL);
    setCategory(ALL);
  }

  async function handleDownload(report: ClientReport) {
    setBusyId(report.id);
    try {
      const result = await getReportDownloadUrlAction({ reportId: report.id });

      if (!result.ok || !result.data) {
        toast.error("Download unavailable", {
          description: result.ok ? "Please try again shortly." : result.error,
        });
        return;
      }

      const anchor = document.createElement("a");
      anchor.href = result.data.url;
      anchor.download = result.data.filename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      toast.success("Download started", { description: report.title });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {variant === "full" && reports.length > 0 ? (
        <>
          <FilterRow>
            <FilterGroup>
              <SearchField
                value={query}
                onChange={setQuery}
                label="Search your documents"
                placeholder="Search by title or note"
              />
              <FilterSelect
                id="report-year"
                label="Filter by financial year"
                value={year}
                options={yearOptions}
                onChange={setYear}
              />
              {categoryOptions.length > 2 ? (
                <FilterSelect
                  id="report-category"
                  label="Filter by document type"
                  value={category}
                  options={categoryOptions}
                  onChange={setCategory}
                />
              ) : null}
            </FilterGroup>
            <ResultCount shown={filtered.length} total={reports.length} noun="document" />
          </FilterRow>
          <ActiveFilters filters={activeFilters} onClearAll={clearAll} />
        </>
      ) : null}

      {!canDownload && reports.length > 0 ? (
        <p className="flex items-start gap-2 rounded-md border border-border bg-secondary/70 px-3 py-2.5 text-[0.8125rem] text-muted-foreground">
          <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            Downloads are not enabled on your account. Your relationship manager can
            turn them on, or send any statement to you directly.
          </span>
        </p>
      ) : null}

      {visible.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={reports.length === 0 ? "No documents yet" : "Nothing matches those filters"}
          description={
            reports.length === 0
              ? "Statements, capital gains summaries and your tax return files are published here as they are prepared."
              : "Widen the filters, or clear them to see every document on file."
          }
          action={
            reports.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={clearAll}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
          {visible.map((report) => (
            <ReportRow
              key={report.id}
              report={report}
              canDownload={canDownload}
              busy={busyId === report.id}
              onDownload={(r) => void handleDownload(r)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
