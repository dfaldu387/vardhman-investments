"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { AllocationDonut } from "@/components/charts/allocation-donut";
import { BondHoldingsTable, MfHoldingsTable } from "@/components/data/holdings-tables";
import { Delta, Money, Xirr } from "@/components/data/figure";
import {
  PERMISSION_DESCRIPTIONS,
  PermissionSwitch,
} from "@/components/admin/permission-switch";
import { BondFormDialog } from "@/components/admin/bond-form-dialog";
import { ReportUploadDialog } from "@/components/admin/report-upload-dialog";
import { deleteReportAction } from "@/server/actions/reports";
import { allocationSlices, type PortfolioTotals } from "@/lib/portfolio";
import { computeReturns, formatBytes, formatDate } from "@/lib/format";
import { REPORT_CATEGORY_LABELS, type PermissionKey } from "@/lib/validations";
import type { BondHolding, ClientReport, MfHolding } from "@/types/database";

const PERMISSION_KEYS: PermissionKey[] = [
  "view_mutual_funds",
  "view_bonds",
  "can_download_reports",
];

/* ------------------------------------------------------------------ KPIs -- */

function Stat({
  label,
  value,
  sub,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  hint?: string;
}) {
  const body = (
    <div className="hover-lift rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
      <p className="text-[0.75rem] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-xl font-semibold leading-none tracking-tight">{value}</p>
      {sub ? <div className="mt-1.5 text-[0.75rem] text-muted-foreground">{sub}</div> : null}
    </div>
  );

  if (!hint) return body;

  return (
    <Tooltip delayDuration={250}>
      <TooltipTrigger asChild>{body}</TooltipTrigger>
      <TooltipContent side="bottom">{hint}</TooltipContent>
    </Tooltip>
  );
}

export function ClientKpiRow({
  totals,
  mfCount,
  bondCount,
}: {
  totals: PortfolioTotals;
  mfCount: number;
  bondCount: number;
}) {
  const returns = computeReturns(totals.invested, totals.total);

  return (
    <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat
        label="Portfolio value"
        value={<Money value={totals.total} compact />}
        sub={<Delta percent={returns.percent} />}
        hint="Current value of every holding on this account, mutual funds and fixed income together."
      />
      <Stat
        label="Mutual funds"
        value={<Money value={totals.mfTotal} compact />}
        sub={`${mfCount} ${mfCount === 1 ? "folio" : "folios"} across CAMS and KFintech`}
      />
      <Stat
        label="Bonds & debentures"
        value={<Money value={totals.bondsTotal} compact />}
        sub={`${bondCount} ${bondCount === 1 ? "position" : "positions"}`}
      />
      <Stat
        label="Blended XIRR"
        value={<Xirr value={totals.blendedXirr} />}
        sub="Value-weighted across rated folios"
        hint="Each folio's XIRR weighted by its current value, so a large folio moves the figure more than a small one. Folios without an XIRR are excluded."
      />
    </div>
  );
}

/* ---------------------------------------------------------------- access -- */

export function ClientAccessCard({
  clientId,
  clientName,
  permissions,
  onChanged,
}: {
  clientId: string;
  clientName: string;
  permissions: Record<PermissionKey, boolean>;
  onChanged?: (key: PermissionKey, value: boolean) => void;
}) {
  const firstName = clientName.split(" ")[0];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Portal access</CardTitle>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
          Controls what {firstName} sees when signed in. Saves immediately, and is
          enforced in the database — not just hidden in the interface.
        </p>
      </CardHeader>
      <CardContent className="divide-y divide-border pt-0">
        {PERMISSION_KEYS.map((key) => (
          <PermissionSwitch
            key={key}
            clientId={clientId}
            clientName={clientName}
            permissionKey={key}
            checked={permissions[key]}
            description={PERMISSION_DESCRIPTIONS[key]}
            onChanged={onChanged}
            withLabel
          />
        ))}
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------- holdings -- */

export function ClientHoldingsTabs({
  clientId,
  clientName,
  mf,
  bonds,
  onChanged,
}: {
  clientId: string;
  clientName: string;
  mf: MfHolding[];
  bonds: BondHolding[];
  onChanged?: () => void;
}) {
  const [bondDialogOpen, setBondDialogOpen] = React.useState(false);

  return (
    <>
      <Card className="overflow-hidden">
        <Tabs defaultValue="mf">
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b border-border pb-4">
            <TabsList>
              <TabsTrigger value="mf">
                Mutual funds
                <Badge variant="default" className="ml-1">
                  {mf.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="bonds">
                Bonds
                <Badge variant="default" className="ml-1">
                  {bonds.length}
                </Badge>
              </TabsTrigger>
            </TabsList>

            <Button size="sm" onClick={() => setBondDialogOpen(true)}>
              <Plus className="size-4" aria-hidden />
              <span className="hidden sm:inline">Add bond</span>
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            <TabsContent value="mf">
              <MfHoldingsTable rows={mf} />
            </TabsContent>
            <TabsContent value="bonds">
              <BondHoldingsTable rows={bonds} />
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      <BondFormDialog
        open={bondDialogOpen}
        onOpenChange={setBondDialogOpen}
        clientId={clientId}
        clientName={clientName}
        onSaved={onChanged}
      />
    </>
  );
}

/* ------------------------------------------------------------- documents -- */

export function ClientDocumentsPanel({
  clientId,
  clientName,
  clientEmail,
  reports,
  canDownload,
  onChanged,
}: {
  clientId: string;
  clientName: string;
  clientEmail: string;
  reports: ClientReport[];
  canDownload: boolean;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<ClientReport | null>(null);
  const [deleting, startDelete] = React.useTransition();

  function handleDelete() {
    const report = pendingDelete;
    if (!report) return;

    startDelete(async () => {
      const result = await deleteReportAction({ reportId: report.id });
      if (!result.ok) {
        toast.error("Document not removed", { description: result.error });
        return;
      }
      toast.success("Document removed", {
        description: `${report.title} is no longer in ${clientName}'s portal.`,
      });
      setPendingDelete(null);
      onChanged?.();
      router.refresh();
    });
  }

  // Newest financial year first, then by title.
  const grouped = React.useMemo(() => {
    const byYear = new Map<string, ClientReport[]>();
    for (const r of reports) {
      const list = byYear.get(r.financial_year) ?? [];
      list.push(r);
      byYear.set(r.financial_year, list);
    }
    return [...byYear.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [reports]);

  return (
    <>
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Documents</CardTitle>
            <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
              Statements and return files published to this portal.{" "}
              {canDownload ? (
                <span className="text-gain">Downloads are enabled.</span>
              ) : (
                <span className="text-warning">
                  Downloads are disabled — titles are visible but the files are locked.
                </span>
              )}
            </p>
          </div>
          <Button size="sm" onClick={() => setUploadOpen(true)} className="shrink-0">
            <Upload className="size-4" aria-hidden />
            <span className="hidden sm:inline">Upload</span>
          </Button>
        </CardHeader>

        <CardContent className="pt-0">
          {reports.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents yet"
              description={`Publish a statement or tax return file and ${clientName.split(" ")[0]} will see it in their portal immediately.`}
              action={
                <Button size="sm" variant="secondary" onClick={() => setUploadOpen(true)}>
                  <Upload className="size-4" aria-hidden />
                  Upload the first document
                </Button>
              }
            />
          ) : (
            <div className="space-y-5">
              {grouped.map(([year, docs]) => (
                <div key={year}>
                  <p className="num mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {year}
                  </p>
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {docs.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-secondary/50"
                      >
                        <span
                          aria-hidden
                          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground"
                        >
                          <FileText className="size-4" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.8125rem] font-medium leading-tight">
                            {doc.title}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.6875rem] text-muted-foreground">
                            <Badge
                              variant={doc.category === "returns" ? "info" : "outline"}
                            >
                              {REPORT_CATEGORY_LABELS[doc.category]}
                            </Badge>
                            <span className="num">{formatBytes(doc.file_size)}</span>
                            <span aria-hidden>·</span>
                            <span className="num">{formatDate(doc.created_at)}</span>
                          </p>
                          {doc.note ? (
                            <p className="mt-1 text-[0.75rem] leading-relaxed text-muted-foreground">
                              {doc.note}
                            </p>
                          ) : null}
                        </div>

                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setPendingDelete(doc)}
                          aria-label={`Remove ${doc.title}`}
                          className="shrink-0 hover:bg-loss-subtle hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ReportUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        clients={[{ id: clientId, full_name: clientName, email: clientEmail }]}
        fixedClientId={clientId}
        onUploaded={onChanged}
      />

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove this document?</DialogTitle>
            <DialogDescription>
              {pendingDelete ? (
                <>
                  <span className="font-medium text-foreground">{pendingDelete.title}</span>{" "}
                  will be deleted from storage and will disappear from{" "}
                  {clientName.split(" ")[0]}&rsquo;s portal. This cannot be undone.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setPendingDelete(null)}
              disabled={deleting}
            >
              Keep it
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Removing…
                </>
              ) : (
                <>
                  <Trash2 className="size-4" aria-hidden />
                  Remove document
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------ allocation -- */

export function ClientAllocationCard({
  totals,
  size = "md",
}: {
  totals: PortfolioTotals;
  size?: "sm" | "md";
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Asset allocation</CardTitle>
        <p className="text-[0.8125rem] text-muted-foreground">
          Current value by registrar and asset class.
        </p>
      </CardHeader>
      <CardContent>
        <AllocationDonut slices={allocationSlices(totals)} size={size} />
      </CardContent>
    </Card>
  );
}
