import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  Mail,
  Phone,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { loadAdminClientDetail } from "@/lib/admin-client-detail";
import { summarise } from "@/lib/portfolio";
import { formatDate, initials } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  ClientAccessCard,
  ClientAllocationCard,
  ClientDocumentsPanel,
  ClientHoldingsTabs,
  ClientKpiRow,
} from "@/components/admin/client-panels";

/**
 * Resolving the client here, not only in the page body, is deliberate: metadata
 * runs before the streamed response flushes its headers, so `notFound()` can
 * still set a 404 status. Called from the page too, React `cache` makes it one
 * round-trip.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const detail = await loadAdminClientDetail(id);
  if (!detail) notFound();
  return { title: detail.profile.full_name };
}

function Meta({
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
 * Full client-wise view.
 *
 * The same panels the slide-over composes, laid out with room to breathe — this
 * is where the owner works on one client for a while, rather than glancing.
 */
export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const detail = await loadAdminClientDetail(id);
  if (!detail) notFound();

  const { profile, permissions, mf, bonds, reports } = detail;
  const totals = summarise(mf, bonds);
  const restricted =
    !permissions.view_mutual_funds ||
    !permissions.view_bonds ||
    !permissions.can_download_reports;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/admin/customers">
          <ArrowLeft className="size-4" aria-hidden />
          All customers
        </Link>
      </Button>

      <Card>
        <CardContent className="space-y-5 p-5">
          <div className="flex flex-wrap items-start gap-4">
            <span
              aria-hidden
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-sm font-semibold text-primary"
            >
              {initials(profile.full_name)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-xl font-semibold tracking-tight">
                  {profile.full_name}
                </h2>
                {restricted ? (
                  <Badge variant="warning">Restricted portal access</Badge>
                ) : (
                  <Badge variant="gain">Full portal access</Badge>
                )}
              </div>
              <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                Everything on this page is the owner&rsquo;s view of the whole book.
                What the client sees is governed by the switches under Portal access.
              </p>
            </div>
          </div>

          <div className="grid gap-x-5 gap-y-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <Meta icon={Mail} label="E-mail" value={profile.email} />
            <Meta icon={Phone} label="Phone" value={profile.phone ?? "—"} />
            <Meta icon={CreditCard} label="PAN" value={profile.pan_masked ?? "—"} />
            <Meta
              icon={CalendarDays}
              label="Client since"
              value={formatDate(profile.created_at)}
            />
          </div>
        </CardContent>
      </Card>

      <ClientKpiRow totals={totals} mfCount={mf.length} bondCount={bonds.length} />

      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        <ClientAllocationCard totals={totals} />
        <ClientAccessCard
          clientId={profile.id}
          clientName={profile.full_name}
          permissions={permissions}
        />
      </div>

      <ClientHoldingsTabs
        clientId={profile.id}
        clientName={profile.full_name}
        mf={mf}
        bonds={bonds}
      />

      <ClientDocumentsPanel
        clientId={profile.id}
        clientName={profile.full_name}
        clientEmail={profile.email}
        reports={reports}
        canDownload={permissions.can_download_reports}
      />
    </div>
  );
}
