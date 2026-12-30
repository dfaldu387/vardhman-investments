"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  CreditCard,
  Mail,
  Phone,
  Plus,
} from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AllocationDonut } from "@/components/charts/allocation-donut";
import { BondHoldingsTable, MfHoldingsTable } from "@/components/data/holdings-tables";
import { Delta, Money, Xirr } from "@/components/data/figure";
import {
  PERMISSION_DESCRIPTIONS,
  PermissionSwitch,
} from "@/components/admin/permission-switch";
import { BondFormDialog } from "@/components/admin/bond-form-dialog";
import { getClientDetailAction, type ClientDetail } from "@/server/actions/clients";
import { allocationSlices, summarise } from "@/lib/portfolio";
import { computeReturns, formatDate, initials } from "@/lib/format";
import type { PermissionKey } from "@/lib/validations";

interface ClientDetailDrawerProps {
  clientId: string | null;
  clientName: string;
  onOpenChange: (open: boolean) => void;
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-[var(--radius-card)] border border-border bg-card p-4">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-[var(--radius-card)]" />
      <Skeleton className="h-72 w-full rounded-[var(--radius-card)]" />
    </div>
  );
}

function MetaItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="text-[0.625rem] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          {label}
        </p>
        <p className="num truncate text-[0.8125rem]">{value}</p>
      </div>
    </div>
  );
}

export function ClientDetailDrawer({
  clientId,
  clientName,
  onOpenChange,
}: ClientDetailDrawerProps) {
  const router = useRouter();
  const [detail, setDetail] = React.useState<ClientDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [bondDialogOpen, setBondDialogOpen] = React.useState(false);

  const load = React.useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    const result = await getClientDetailAction({ clientId: id });
    if (result.ok && result.data) {
      setDetail(result.data);
    } else {
      setDetail(null);
      setError(result.ok ? "That client could not be loaded." : result.error);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    if (!clientId) {
      setDetail(null);
      setError(null);
      return;
    }
    void load(clientId);
  }, [clientId, load]);

  function handlePermissionChanged(key: PermissionKey, value: boolean) {
    setDetail((prev) =>
      prev ? { ...prev, permissions: { ...prev.permissions, [key]: value } } : prev,
    );
    router.refresh();
  }

  // The owner always sees the whole book; permissions describe the client's view.
  const totals = detail ? summarise(detail.mf, detail.bonds) : null;
  const returns = totals ? computeReturns(totals.invested, totals.total) : null;

  return (
    <>
      <Sheet open={Boolean(clientId)} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-[0.8125rem] font-semibold text-primary"
              >
                {initials(detail?.profile.full_name ?? clientName)}
              </span>
              <div className="min-w-0">
                <SheetTitle className="truncate">
                  {detail?.profile.full_name ?? clientName}
                </SheetTitle>
                <SheetDescription>
                  Holdings, access and documents for this account.
                </SheetDescription>
              </div>
            </div>

            {detail ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetaItem icon={Mail} label="E-mail" value={detail.profile.email} />
                <MetaItem icon={Phone} label="Phone" value={detail.profile.phone ?? "—"} />
                <MetaItem
                  icon={CreditCard}
                  label="PAN"
                  value={detail.profile.pan_masked ?? "—"}
                />
                <MetaItem
                  icon={CalendarDays}
                  label="Client since"
                  value={formatDate(detail.profile.created_at)}
                />
              </div>
            ) : null}
          </SheetHeader>

          <SheetBody>
            {loading && !detail ? <DetailSkeleton /> : null}

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[var(--radius-card)] border border-destructive/25 bg-loss-subtle px-4 py-3 text-[0.8125rem] text-destructive"
              >
                <AlertCircle className="mt-px size-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            ) : null}

            {detail && totals && returns ? (
              <div className="space-y-5">
                {/* KPIs */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
                    <p className="text-[0.75rem] font-medium text-muted-foreground">
                      Portfolio value
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tracking-tight">
                      <Money value={totals.total} compact />
                    </p>
                    <p className="mt-1">
                      <Delta percent={returns.percent} />
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
                    <p className="text-[0.75rem] font-medium text-muted-foreground">
                      Mutual funds
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tracking-tight">
                      <Money value={totals.mfTotal} compact />
                    </p>
                    <p className="num mt-1 text-[0.75rem] text-muted-foreground">
                      {detail.mf.length} {detail.mf.length === 1 ? "folio" : "folios"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
                    <p className="text-[0.75rem] font-medium text-muted-foreground">
                      Bonds &amp; debentures
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tracking-tight">
                      <Money value={totals.bondsTotal} compact />
                    </p>
                    <p className="num mt-1 text-[0.75rem] text-muted-foreground">
                      {detail.bonds.length}{" "}
                      {detail.bonds.length === 1 ? "position" : "positions"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
                    <p className="text-[0.75rem] font-medium text-muted-foreground">
                      Blended XIRR
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tracking-tight">
                      <Xirr value={totals.blendedXirr} />
                    </p>
                    <p className="text-[0.75rem] text-muted-foreground">
                      Value-weighted, mutual funds
                    </p>
                  </div>
                </div>

                {/* Allocation + access */}
                <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
                  <Card>
                    <CardHeader>
                      <CardTitle>Asset allocation</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <AllocationDonut slices={allocationSlices(totals)} size="sm" />
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Portal access</CardTitle>
                      <p className="text-[0.8125rem] text-muted-foreground">
                        Controls what {detail.profile.full_name.split(" ")[0]} sees when
                        signed in. Saves immediately.
                      </p>
                    </CardHeader>
                    <CardContent className="divide-y divide-border pt-0">
                      {(
                        [
                          "view_mutual_funds",
                          "view_bonds",
                          "can_download_reports",
                        ] as PermissionKey[]
                      ).map((key) => (
                        <PermissionSwitch
                          key={key}
                          clientId={detail.profile.id}
                          clientName={detail.profile.full_name}
                          permissionKey={key}
                          checked={detail.permissions[key]}
                          description={PERMISSION_DESCRIPTIONS[key]}
                          onChanged={handlePermissionChanged}
                          withLabel
                        />
                      ))}
                    </CardContent>
                  </Card>
                </div>

                {/* Holdings */}
                <Card>
                  <CardHeader className="pb-3">
                    <Tabs defaultValue="mf">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <TabsList>
                          <TabsTrigger value="mf">
                            Mutual funds
                            <Badge variant="default" className="ml-1">
                              {detail.mf.length}
                            </Badge>
                          </TabsTrigger>
                          <TabsTrigger value="bonds">
                            Bonds
                            <Badge variant="default" className="ml-1">
                              {detail.bonds.length}
                            </Badge>
                          </TabsTrigger>
                        </TabsList>

                        <Button size="sm" onClick={() => setBondDialogOpen(true)}>
                          <Plus className="size-4" aria-hidden />
                          Add bond
                        </Button>
                      </div>

                      <TabsContent value="mf" className="-mx-5 mt-4">
                        <MfHoldingsTable rows={detail.mf} />
                      </TabsContent>
                      <TabsContent value="bonds" className="-mx-5 mt-4">
                        <BondHoldingsTable rows={detail.bonds} />
                      </TabsContent>
                    </Tabs>
                  </CardHeader>
                </Card>

                {/* Documents */}
                <Card>
                  <CardHeader>
                    <CardTitle>Reports on file</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {detail.reports.length === 0 ? (
                      <p className="text-[0.8125rem] text-muted-foreground">
                        No statements have been published for this client yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {detail.reports.map((r) => (
                          <li
                            key={r.id}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <span className="min-w-0 truncate text-[0.8125rem]">
                              {r.title}
                            </span>
                            <Badge variant="outline" className="num shrink-0">
                              {r.financial_year}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : null}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {detail ? (
        <BondFormDialog
          open={bondDialogOpen}
          onOpenChange={setBondDialogOpen}
          clientId={detail.profile.id}
          clientName={detail.profile.full_name}
          onSaved={() => void load(detail.profile.id)}
        />
      ) : null}
    </>
  );
}
