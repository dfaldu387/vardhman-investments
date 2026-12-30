import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { loadCustomerRows } from "@/lib/admin-customers";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomersView } from "@/components/admin/customers-view";
import { formatINRCompactLabel } from "@/lib/format";

export const metadata: Metadata = { title: "Customers" };

/**
 * The Suspense boundary lives inside the page rather than in a `loading.tsx`.
 *
 * A route-level `loading.tsx` here would wrap every nested segment too,
 * including /admin/customers/[id] — and once that boundary flushes the shell,
 * a `notFound()` deeper in the tree can no longer set a 404 status. Scoping the
 * boundary to this page's own body keeps both the skeleton and the status code.
 */
async function CustomerBook() {
  const rows = await loadCustomerRows();

  const book = rows.reduce((acc, row) => acc + Number(row.total_value), 0);
  const restricted = rows.filter(
    (row) => !(row.view_mutual_funds && row.view_bonds && row.can_download_reports),
  ).length;

  return (
    <>
      <p className="-mt-3 text-[0.8125rem] text-muted-foreground">
        {rows.length} client {rows.length === 1 ? "account" : "accounts"} ·{" "}
        <span className="num">{formatINRCompactLabel(book)}</span> under management
        {restricted > 0
          ? ` · ${restricted} with at least one portal permission switched off`
          : ""}
        .
      </p>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <CustomersView rows={rows} />
        </CardContent>
      </Card>
    </>
  );
}

function BookSkeleton() {
  return (
    <>
      <Skeleton className="-mt-3 h-4 w-80 max-w-full" />
      <Skeleton className="h-[32rem] w-full rounded-[var(--radius-card)]" />
    </>
  );
}

export default async function CustomersPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Every client account, what they hold, and what they can see in their portal."
      />

      <Suspense fallback={<BookSkeleton />}>
        <CustomerBook />
      </Suspense>
    </div>
  );
}
