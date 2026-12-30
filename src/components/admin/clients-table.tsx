"use client";

import * as React from "react";
import { ArrowUpDown, ChevronRight, Search, Users, X } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Delta, Money, Xirr } from "@/components/data/figure";
import { PermissionSwitch } from "@/components/admin/permission-switch";
import { ClientDetailDrawer } from "@/components/admin/client-detail-drawer";
import { computeReturns, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminClientRow } from "@/types/database";

type SortKey = "total_value" | "full_name" | "blended_xirr";

const SORTS: Record<SortKey, { label: string; compare: (a: AdminClientRow, b: AdminClientRow) => number }> = {
  total_value: {
    label: "Portfolio value",
    compare: (a, b) => Number(b.total_value) - Number(a.total_value),
  },
  full_name: {
    label: "Name",
    compare: (a, b) => a.full_name.localeCompare(b.full_name, "en-IN"),
  },
  blended_xirr: {
    label: "XIRR",
    compare: (a, b) => (Number(b.blended_xirr) || -Infinity) - (Number(a.blended_xirr) || -Infinity),
  },
};

export function ClientsTable({ rows }: { rows: AdminClientRow[] }) {
  const [query, setQuery] = React.useState("");
  const [sortKey, setSortKey] = React.useState<SortKey>("total_value");
  const [selected, setSelected] = React.useState<AdminClientRow | null>(null);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = needle
      ? rows.filter((row) =>
          [row.full_name, row.email, row.phone ?? "", row.pan_masked ?? ""].some((field) =>
            field.toLowerCase().includes(needle),
          ),
        )
      : rows;
    return [...matched].sort(SORTS[sortKey].compare);
  }, [rows, query, sortKey]);

  const cycleSort = () => {
    const keys = Object.keys(SORTS) as SortKey[];
    setSortKey(keys[(keys.indexOf(sortKey) + 1) % keys.length]);
  };

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, e-mail, phone or PAN"
            aria-label="Search clients"
            className="pl-8 pr-8"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <p className="num text-[0.75rem] text-muted-foreground">
            {filtered.length} of {rows.length}
          </p>
          <Button variant="secondary" size="sm" onClick={cycleSort}>
            <ArrowUpDown className="size-3.5" aria-hidden />
            {SORTS[sortKey].label}
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={rows.length === 0 ? "No clients yet" : "No matching clients"}
          description={
            rows.length === 0
              ? "Clients appear here once their accounts are provisioned."
              : "Try a different name, e-mail address, phone number or PAN."
          }
          action={
            rows.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
                Clear search
              </Button>
            ) : null
          }
        />
      ) : (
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
              <TableHead className="min-w-[13rem] text-center">
                <span className="sr-only">Portal permissions: </span>
                Funds · Bonds · Reports
              </TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>

          <TableBody>
            {filtered.map((row) => {
              const ret = computeReturns(Number(row.total_invested), Number(row.total_value));
              return (
                <TableRow
                  key={row.client_id}
                  onClick={() => setSelected(row)}
                  className={cn(
                    "cursor-pointer hover:bg-secondary/50",
                    selected?.client_id === row.client_id && "bg-primary-subtle/60",
                  )}
                >
                  <TableCell>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden
                        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[0.6875rem] font-semibold text-primary"
                      >
                        {initials(row.full_name)}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected(row);
                          }}
                          className="truncate text-left text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        >
                          {row.full_name}
                        </button>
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
                    <Xirr value={row.blended_xirr === null ? null : Number(row.blended_xirr)} />
                  </TableCell>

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

                  <TableCell className="text-right">
                    <ChevronRight
                      className="ml-auto size-4 text-muted-foreground"
                      aria-hidden
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <ClientDetailDrawer
        clientId={selected?.client_id ?? null}
        clientName={selected?.full_name ?? ""}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </>
  );
}
