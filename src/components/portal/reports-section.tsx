"use client";

import * as React from "react";
import { toast } from "sonner";
import { Download, FileText, Loader2, Lock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getReportDownloadUrlAction } from "@/server/actions/reports";
import { formatDate } from "@/lib/format";
import type { ClientReport } from "@/types/database";

const ALL = "__all__";

interface ReportsSectionProps {
  reports: ClientReport[];
  canDownload: boolean;
}

export function ReportsSection({ reports, canDownload }: ReportsSectionProps) {
  const [year, setYear] = React.useState<string>(ALL);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Only offer years that actually have documents.
  const years = React.useMemo(
    () =>
      Array.from(new Set(reports.map((r) => r.financial_year))).sort((a, b) =>
        b.localeCompare(a),
      ),
    [reports],
  );

  const visible = React.useMemo(
    () => (year === ALL ? reports : reports.filter((r) => r.financial_year === year)),
    [reports, year],
  );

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
    <TooltipProvider>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.8125rem] text-muted-foreground">
            {reports.length === 0
              ? "Statements published to your account appear here."
              : `${visible.length} ${visible.length === 1 ? "document" : "documents"}${
                  year === ALL ? "" : ` for ${year}`
                }.`}
          </p>

          {years.length > 1 ? (
            <div className="w-full sm:w-48">
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger aria-label="Filter by financial year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All financial years</SelectItem>
                  {years.map((fy) => (
                    <SelectItem key={fy} value={fy}>
                      {fy}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        {!canDownload && reports.length > 0 ? (
          <p className="flex items-start gap-2 rounded-md border border-border bg-secondary/70 px-3 py-2.5 text-[0.8125rem] text-muted-foreground">
            <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              Downloads are not enabled on your account. Your relationship manager
              can turn them on, or send any statement to you directly.
            </span>
          </p>
        ) : null}

        {visible.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={reports.length === 0 ? "No statements yet" : "Nothing for that year"}
            description={
              reports.length === 0
                ? "Portfolio statements and capital gains documents will be published here each financial year."
                : "Choose another financial year to see the documents on file."
            }
            action={
              reports.length > 0 && year !== ALL ? (
                <Button variant="secondary" size="sm" onClick={() => setYear(ALL)}>
                  Show all years
                </Button>
              ) : null
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {visible.map((report) => (
              <li
                key={report.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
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
                    <p className="num mt-1 flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
                      <Badge variant="outline">{report.financial_year}</Badge>
                      <span>Published {formatDate(report.created_at)}</span>
                    </p>
                  </div>
                </div>

                {canDownload ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0 self-start sm:self-auto"
                    onClick={() => void handleDownload(report)}
                    disabled={busyId === report.id}
                  >
                    {busyId === report.id ? (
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
                      {/* A disabled button takes no pointer events, so the
                          tooltip is anchored to a wrapper instead. */}
                      <span className="shrink-0 self-start sm:self-auto">
                        <Button variant="secondary" size="sm" disabled>
                          <Lock className="size-4" aria-hidden />
                          Locked
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      Report downloads are disabled on your account.
                    </TooltipContent>
                  </Tooltip>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </TooltipProvider>
  );
}
