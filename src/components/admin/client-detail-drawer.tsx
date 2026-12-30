"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Mail,
  Phone,
} from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ClientAccessCard,
  ClientAllocationCard,
  ClientDocumentsPanel,
  ClientHoldingsTabs,
  ClientKpiRow,
} from "@/components/admin/client-panels";
import { getClientDetailAction, type ClientDetail } from "@/server/actions/clients";
import { summarise } from "@/lib/portfolio";
import { formatDate, initials } from "@/lib/format";
import type { PermissionKey } from "@/lib/validations";

interface ClientDetailDrawerProps {
  clientId: string | null;
  clientName: string;
  onOpenChange: (open: boolean) => void;
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2 rounded-[var(--radius-card)] border border-border bg-card p-4"
          >
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-[var(--radius-card)]" />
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
    <div className="flex min-w-0 items-start gap-2">
      <Icon className="mt-[3px] size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="text-[0.625rem] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          {label}
        </p>
        <p className="num truncate text-[0.8125rem]" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}

/**
 * Client slide-over.
 *
 * Tabbed rather than one long scroll: the owner's four jobs here — read the
 * position, change what the client can see, edit holdings, publish documents —
 * are separate tasks, and stacking them all vertically made every section
 * cramped. The summary row stays visible above the tabs because it is the
 * context for all four.
 */
export function ClientDetailDrawer({
  clientId,
  clientName,
  onOpenChange,
}: ClientDetailDrawerProps) {
  const router = useRouter();
  const [detail, setDetail] = React.useState<ClientDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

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

  const reload = React.useCallback(() => {
    if (detail) void load(detail.profile.id);
  }, [detail, load]);

  // The owner always sees the whole book; permissions describe the client's view.
  const totals = detail ? summarise(detail.mf, detail.bonds) : null;
  const name = detail?.profile.full_name ?? clientName;

  return (
    <Sheet open={Boolean(clientId)} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl lg:max-w-4xl xl:max-w-5xl">
        <SheetHeader>
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-[0.8125rem] font-semibold text-primary"
              >
                {initials(name)}
              </span>
              <div className="min-w-0">
                <SheetTitle className="truncate">{name}</SheetTitle>
                <SheetDescription>
                  Holdings, portal access and documents for this account.
                </SheetDescription>
              </div>
            </div>

            {detail ? (
              <Button asChild variant="secondary" size="sm" className="shrink-0">
                <Link href={`/admin/customers/${detail.profile.id}`}>
                  Full view
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            ) : null}
          </div>

          {detail ? (
            <div className="mt-4 grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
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

          {detail && totals ? (
            <div className="space-y-5">
              <ClientKpiRow
                totals={totals}
                mfCount={detail.mf.length}
                bondCount={detail.bonds.length}
              />

              <Tabs defaultValue="holdings">
                <TabsList className="w-full justify-start overflow-x-auto">
                  <TabsTrigger value="holdings">Holdings</TabsTrigger>
                  <TabsTrigger value="documents">
                    Documents
                    <Badge variant="default" className="ml-1">
                      {detail.reports.length}
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger value="access">Portal access</TabsTrigger>
                </TabsList>

                <TabsContent value="holdings" className="mt-4 space-y-4">
                  <ClientHoldingsTabs
                    clientId={detail.profile.id}
                    clientName={detail.profile.full_name}
                    mf={detail.mf}
                    bonds={detail.bonds}
                    onChanged={reload}
                  />
                  <ClientAllocationCard totals={totals} size="sm" />
                </TabsContent>

                <TabsContent value="documents" className="mt-4">
                  <ClientDocumentsPanel
                    clientId={detail.profile.id}
                    clientName={detail.profile.full_name}
                    clientEmail={detail.profile.email}
                    reports={detail.reports}
                    canDownload={detail.permissions.can_download_reports}
                    onChanged={reload}
                  />
                </TabsContent>

                <TabsContent value="access" className="mt-4">
                  <ClientAccessCard
                    clientId={detail.profile.id}
                    clientName={detail.profile.full_name}
                    permissions={detail.permissions}
                    onChanged={handlePermissionChanged}
                  />
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
