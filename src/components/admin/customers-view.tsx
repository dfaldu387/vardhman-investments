"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, FileText, Upload, Users } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  FilterBar,
  FilterGroup,
  FilterRow,
  FilterSelect,
  ResultCount,
  SearchField,
  type ActiveFilter,
} from "@/components/ui/filter-bar";
import { Delta, Money, Xirr } from "@/components/data/figure";
import { PermissionSwitch } from "@/components/admin/permission-switch";
import { ClientDetailDrawer } from "@/components/admin/client-detail-drawer";
import { ReportUploadDialog } from "@/components/admin/report-upload-dialog";
import { computeReturns, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminClientRow } from "@/types/database";

/* --------------------------------------------------------------- filters -- */

type AccessFilter = "all" | "full" | "restricted" | "no_downloads";
type AssetFilter = "all" | "mf" | "bonds" | "both" | "none";
type SizeFilter = "all" | "large" | "mid" | "small";
type SortKey = "value_desc" | "value_asc" | "name" | "xirr" | "return" | "newest";

const ACCESS_OPTIONS = [
  { value: "all", label: "Any access" },
  { value: "full", label: "Full access" },
  { value: "restricted", label: "Restricted" },
  { value: "no_downloads", label: "Downloads off" },
];

const ASSET_OPTIONS = [
  { value: "all", label: "Any holdings" },
  { value: "both", label: "Funds + bonds" },
  { value: "mf", label: "Funds only" },
  { value: "bonds", label: "Bonds only" },
  { value: "none", label: "No holdings" },
];

/** Bands chosen to match how the desk actually segments the book. */
const SIZE_OPTIONS = [
  { value: "all", label: "Any size" },
  { value: "large", label: "Above ₹1 Cr" },
  { value: "mid", label: "₹25 L – ₹1 Cr" },
  { value: "small", label: "Under ₹25 L" },
];

const SORT_OPTIONS = [
  { value: "value_desc", label: "Largest first" },
  { value: "value_asc", label: "Smallest first" },
  { value: "name", label: "Name A–Z" },
  { value: "xirr", label: "Best XIRR" },
  { value: "return", label: "Best return" },
  { value: "newest", label: "Newest client" },
];

const ONE_CRORE = 10_000_000;
const TWENTY_FIVE_LAKH = 2_500_000;

function hasFullAccess(row: AdminClientRow) {
  return row.view_mutual_funds && row.view_bonds && row.can_download_reports;
}

export interface CustomerRow extends AdminClientRow {
  /** Documents published to this client, from admin_report_summary(). */
  document_count: number;
  returns_filed: number;
}

/* ------------------------------------------------------------------ view -- */

export function CustomersView({
  rows,
  /** Compact mode drops the document columns — used on the overview page. */
  variant = "full",
}: {
  rows: CustomerRow[];
  variant?: "full" | "compact";
}) {
  const [query, setQuery] = React.useState("");
  const [access, setAccess] = React.useState<AccessFilter>("all");
  const [asset, setAsset] = React.useState<AssetFilter>("all");
  const [size, setSize] = React.useState<SizeFilter>("all");
  const [sort, setSort] = React.useState<SortKey>("value_desc");
  const [selected, setSelected] = React.useState<CustomerRow | null>(null);
  const [uploadFor, setUploadFor] = React.useState<CustomerRow | null>(null);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();

    const matched = rows.filter((row) => {
      if (
        needle &&
        ![row.full_name, row.email, row.phone ?? "", row.pan_masked ?? ""].some((field) =>
          field.toLowerCase().includes(needle),
        )
      ) {
        return false;
      }

      if (access === "full" && !hasFullAccess(row)) return false;
      if (access === "restricted" && hasFullAccess(row)) return false;
      if (access === "no_downloads" && row.can_download_reports) return false;

      const mf = Number(row.mf_value) > 0;
      const bonds = Number(row.bond_value) > 0;
      if (asset === "mf" && !(mf && !bonds)) return false;
      if (asset === "bonds" && !(bonds && !mf)) return false;
      if (asset === "both" && !(mf && bonds)) return false;
      if (asset === "none" && (mf || bonds)) return false;

      const value = Number(row.total_value);
      if (size === "large" && value < ONE_CRORE) return false;
      if (size === "mid" && (value < TWENTY_FIVE_LAKH || value >= ONE_CRORE)) return false;
      if (size === "small" && value >= TWENTY_FIVE_LAKH) return false;

      return true;
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      switch (sort) {
        case "value_asc":
          return Number(a.total_value) - Number(b.total_value);
        case "name":
          return a.full_name.localeCompare(b.full_name, "en-IN");
        case "xirr":
          // Unrated folios sort last rather than reading as the worst performer.
          return (
            (b.blended_xirr === null ? -Infinity : Number(b.blended_xirr)) -
            (a.blended_xirr === null ? -Infinity : Number(a.blended_xirr))
          );
        case "return": {
          // Accounts with nothing invested have no percentage; sort them last.
          const pct = (row: CustomerRow) =>
            computeReturns(Number(row.total_invested), Number(row.total_value)).percent ??
            -Infinity;
          return pct(b) - pct(a);
        }
        case "newest":
          return b.created_at.localeCompare(a.created_at);
        default:
          return Number(b.total_value) - Number(a.total_value);
      }
    });

    return sorted;
  }, [rows, query, access, asset, size, sort]);

  const activeFilters: ActiveFilter[] = [];
  if (query.trim())
    activeFilters.push({ key: "q", label: `“${query.trim()}”`, onClear: () => setQuery("") });
  if (access !== "all")
    activeFilters.push({
      key: "access",
      label: ACCESS_OPTIONS.find((o) => o.value === access)!.label,
      onClear: () => setAccess("all"),
    });
  if (asset !== "all")
    activeFilters.push({
      key: "asset",
      label: ASSET_OPTIONS.find((o) => o.value === asset)!.label,
      onClear: () => setAsset("all"),
    });
  if (size !== "all")
    activeFilters.push({
      key: "size",
      label: SIZE_OPTIONS.find((o) => o.value === size)!.label,
      onClear: () => setSize("all"),
    });

  function clearAll() {
    setQuery("");
    setAccess("all");
    setAsset("all");
    setSize("all");
  }

  const showDocs = variant === "full";

  return (
    <>
      <FilterBar>
        <FilterRow>
          <FilterGroup>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search clients"
              placeholder="Name, e-mail, phone or PAN"
            />
            <FilterSelect
              id="filter-access"
              label="Filter by portal access"
              value={access}
              options={ACCESS_OPTIONS}
              onChange={(v) => setAccess(v as AccessFilter)}
            />
            <FilterSelect
              id="filter-asset"
              label="Filter by asset class held"
              value={asset}
              options={ASSET_OPTIONS}
              onChange={(v) => setAsset(v as AssetFilter)}
            />
            <FilterSelect
              id="filter-size"
              label="Filter by portfolio size"
              value={size}
              options={SIZE_OPTIONS}
              onChange={(v) => setSize(v as SizeFilter)}
            />
          </FilterGroup>

          <div className="flex items-center gap-3">
            <ResultCount shown={filtered.length} total={rows.length} noun="client" />
            <FilterSelect
              id="filter-sort"
              label="Sort clients"
              value={sort}
              options={SORT_OPTIONS}
              onChange={(v) => setSort(v as SortKey)}
            />
          </div>
        </FilterRow>

        <ActiveFilters filters={activeFilters} onClearAll={clearAll} />
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={rows.length === 0 ? "No clients yet" : "No clients match these filters"}
          description={
            rows.length === 0
              ? "Clients appear here once their accounts are provisioned."
              : "Widen the filters, or clear them to see the whole book again."
          }
          action={
            rows.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={clearAll}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50">
                <TableHead className="min-w-[14rem]">Client</TableHead>
                <TableHead className="min-w-[8rem] text-right">Portfolio value</TableHead>
                <TableHead className="hidden min-w-[7rem] text-right md:table-cell">
                  Return
                </TableHead>
                <TableHead className="hidden min-w-[5.5rem] text-right lg:table-cell">
                  XIRR
                </TableHead>
                {showDocs ? (
                  <TableHead className="hidden min-w-[6rem] text-right xl:table-cell">
                    Documents
                  </TableHead>
                ) : null}
                <TableHead className="min-w-[12rem] text-center">
                  <span className="sr-only">Portal permissions: </span>
                  Funds · Bonds · Reports
                </TableHead>
                <TableHead className="w-24 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {filtered.map((row) => {
                const ret = computeReturns(
                  Number(row.total_invested),
                  Number(row.total_value),
                );
                const restricted = !hasFullAccess(row);

                return (
                  <TableRow
                    key={row.client_id}
                    onClick={() => setSelected(row)}
                    className={cn(
                      "group cursor-pointer transition-colors hover:bg-secondary/60",
                      selected?.client_id === row.client_id && "bg-primary-subtle/60",
                    )}
                  >
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[0.6875rem] font-semibold text-primary transition-colors group-hover:bg-primary-subtle"
                        >
                          {initials(row.full_name)}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelected(row);
                              }}
                              className="truncate text-left text-sm font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                            >
                              {row.full_name}
                            </button>
                            {restricted ? (
                              <Tooltip delayDuration={200}>
                                <TooltipTrigger asChild>
                                  <Badge variant="warning" className="shrink-0">
                                    Restricted
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  At least one portal permission is switched off for this
                                  client.
                                </TooltipContent>
                              </Tooltip>
                            ) : null}
                          </span>
                          <span className="num truncate text-[0.6875rem] text-muted-foreground">
                            {row.email}
                          </span>
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-right font-medium">
                      <Money value={Number(row.total_value)} compact />
                    </TableCell>

                    <TableCell className="hidden text-right md:table-cell">
                      <Delta percent={ret.percent} />
                    </TableCell>

                    <TableCell className="hidden text-right lg:table-cell">
                      <Xirr
                        value={row.blended_xirr === null ? null : Number(row.blended_xirr)}
                      />
                    </TableCell>

                    {showDocs ? (
                      <TableCell className="hidden text-right xl:table-cell">
                        <Tooltip delayDuration={200}>
                          <TooltipTrigger asChild>
                            <span className="num inline-flex items-center gap-1 text-[0.8125rem] text-muted-foreground">
                              <FileText className="size-3.5" aria-hidden />
                              {row.document_count}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {row.document_count} document
                            {row.document_count === 1 ? "" : "s"} published ·{" "}
                            {row.returns_filed} tax return
                            {row.returns_filed === 1 ? "" : "s"}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                    ) : null}

                    <TableCell>
                      <div className="flex items-center justify-center gap-5">
                        <PermissionSwitch
                          clientId={row.client_id}
                          clientName={row.full_name}
                          permissionKey="view_mutual_funds"
                          checked={row.view_mutual_funds}
                        />
                        <PermissionSwitch
                          clientId={row.client_id}
                          clientName={row.full_name}
                          permissionKey="view_bonds"
                          checked={row.view_bonds}
                        />
                        <PermissionSwitch
                          clientId={row.client_id}
                          clientName={row.full_name}
                          permissionKey="can_download_reports"
                          checked={row.can_download_reports}
                        />
                      </div>
                    </TableCell>

                    <TableCell>
                      <div
                        className="flex items-center justify-end gap-0.5"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {showDocs ? (
                          <Tooltip delayDuration={200}>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setUploadFor(row)}
                                aria-label={`Upload a document for ${row.full_name}`}
                              >
                                <Upload className="size-3.5" aria-hidden />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Upload a document</TooltipContent>
                          </Tooltip>
                        ) : null}

                        <Tooltip delayDuration={200}>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon-sm" asChild>
                              <Link
                                href={`/admin/customers/${row.client_id}`}
                                aria-label={`Open the full view for ${row.full_name}`}
                              >
                                <ExternalLink className="size-3.5" aria-hidden />
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Open full client view</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <ClientDetailDrawer
        clientId={selected?.client_id ?? null}
        clientName={selected?.full_name ?? ""}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />

      {uploadFor ? (
        <ReportUploadDialog
          open
          onOpenChange={(open) => {
            if (!open) setUploadFor(null);
          }}
          clients={[
            {
              id: uploadFor.client_id,
              full_name: uploadFor.full_name,
              email: uploadFor.email,
            },
          ]}
          fixedClientId={uploadFor.client_id}
        />
      ) : null}
    </>
  );
}
