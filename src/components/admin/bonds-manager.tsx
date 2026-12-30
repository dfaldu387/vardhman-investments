"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Landmark, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Delta, Money } from "@/components/data/figure";
import { BondFormDialog } from "@/components/admin/bond-form-dialog";
import { deleteBondAction } from "@/server/actions/bonds";
import { computeReturns, formatDate, formatRate, timeToMaturity } from "@/lib/format";
import type { BondHolding } from "@/types/database";

export interface BondClientOption {
  id: string;
  full_name: string;
  email: string;
}

interface BondsManagerProps {
  bonds: BondHolding[];
  clients: BondClientOption[];
}

const ALL = "__all__";

export function BondsManager({ bonds, clients }: BondsManagerProps) {
  const router = useRouter();
  const [clientFilter, setClientFilter] = React.useState<string>(ALL);
  const [query, setQuery] = React.useState("");
  const [editing, setEditing] = React.useState<BondHolding | null>(null);
  const [creatingFor, setCreatingFor] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<BondHolding | null>(null);
  const [deleting, startDelete] = React.useTransition();

  const nameById = React.useMemo(
    () => new Map(clients.map((c) => [c.id, c.full_name])),
    [clients],
  );

  const rows = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return bonds
      .filter((bond) => clientFilter === ALL || bond.client_id === clientFilter)
      .filter((bond) => {
        if (!needle) return true;
        const client = nameById.get(bond.client_id) ?? "";
        return (
          bond.issuer.toLowerCase().includes(needle) ||
          client.toLowerCase().includes(needle)
        );
      });
  }, [bonds, clientFilter, query, nameById]);

  const invested = rows.reduce((acc, r) => acc + Number(r.invested_amount), 0);
  const current = rows.reduce((acc, r) => acc + Number(r.current_value), 0);
  const totals = computeReturns(invested, current);
  const weightedCoupon =
    invested > 0
      ? rows.reduce((acc, r) => acc + Number(r.coupon_rate) * Number(r.invested_amount), 0) /
        invested
      : null;

  const filtersActive = clientFilter !== ALL || query.trim() !== "";

  function handleDelete() {
    const bond = pendingDelete;
    if (!bond) return;

    startDelete(async () => {
      const result = await deleteBondAction({ bondId: bond.id });
      if (!result.ok) {
        toast.error("Bond not removed", { description: result.error });
        return;
      }
      toast.success("Bond removed", {
        description: `${bond.issuer} · ${nameById.get(bond.client_id) ?? "client"}`,
      });
      setPendingDelete(null);
      router.refresh();
    });
  }


  return (
    <div className="space-y-4">
      {/* Filters sit directly above the data they control. */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-3.5 shadow-card lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search issuer or client"
            aria-label="Search bonds"
            className="pl-8"
          />
        </div>

        <div className="w-full lg:max-w-[16rem]">
          <Select value={clientFilter} onValueChange={setClientFilter}>
            <SelectTrigger aria-label="Filter by client">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All clients</SelectItem>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filtersActive ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setClientFilter(ALL);
              setQuery("");
            }}
          >
            <X className="size-3.5" aria-hidden />
            Reset
          </Button>
        ) : null}

        <div className="flex items-center gap-3 lg:ml-auto">
          <p className="num hidden text-[0.75rem] text-muted-foreground sm:block">
            {rows.length} of {bonds.length} positions
          </p>
          <AddBondButton
            clients={clients}
            presetClientId={clientFilter === ALL ? null : clientFilter}
            onPick={setCreatingFor}
          />
        </div>
      </div>

      {/* Summary of whatever the filters currently select. */}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border shadow-card lg:grid-cols-4">
        {[
          { label: "Current value", node: <Money value={current} compact /> },
          { label: "Amount invested", node: <Money value={invested} compact /> },
          { label: "Unrealised gain", node: <Delta percent={totals.percent} size="md" /> },
          {
            label: "Weighted coupon",
            node: (
              <span className="num">
                {weightedCoupon === null ? "—" : formatRate(weightedCoupon)}
              </span>
            ),
          },
        ].map((item) => (
          <div key={item.label} className="bg-card px-4 py-3">
            <dt className="text-[0.75rem] text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 text-base font-semibold tracking-tight">{item.node}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card shadow-card">
        {rows.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title={bonds.length === 0 ? "No bonds recorded" : "No matching positions"}
            description={
              bonds.length === 0
                ? "Add the first bond or debenture to start tracking fixed income for your clients."
                : "Adjust the filters to see other positions."
            }
            action={
              filtersActive ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setClientFilter(ALL);
                    setQuery("");
                  }}
                >
                  Reset filters
                </Button>
              ) : null
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50">
                <TableHead className="min-w-[14rem]">Issuer</TableHead>
                <TableHead className="min-w-[9rem]">Client</TableHead>
                <TableHead className="min-w-[5.5rem] text-right">Coupon</TableHead>
                <TableHead className="hidden min-w-[9rem] md:table-cell">Maturity</TableHead>
                <TableHead className="min-w-[7rem] text-right">Invested</TableHead>
                <TableHead className="min-w-[7.5rem] text-right">Current value</TableHead>
                <TableHead className="hidden min-w-[6.5rem] text-right sm:table-cell">
                  Gain
                </TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {rows.map((bond) => {
                const ret = computeReturns(
                  Number(bond.invested_amount),
                  Number(bond.current_value),
                );
                const clientName = nameById.get(bond.client_id) ?? "Unknown client";
                return (
                  <TableRow key={bond.id} className="hover:bg-secondary/40">
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium leading-snug">{bond.issuer}</span>
                        <span className="num text-[0.6875rem] text-muted-foreground md:hidden">
                          {formatDate(bond.maturity_date)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-[0.8125rem]">{clientName}</TableCell>
                    <TableCell className="num text-right font-medium">
                      {formatRate(Number(bond.coupon_rate))}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-col gap-0.5">
                        <span className="num text-[0.8125rem]">
                          {formatDate(bond.maturity_date)}
                        </span>
                        <span className="num text-[0.6875rem] text-muted-foreground">
                          {timeToMaturity(bond.maturity_date)} remaining
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-[0.8125rem] text-muted-foreground">
                      <Money value={Number(bond.invested_amount)} />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      <Money value={Number(bond.current_value)} />
                    </TableCell>
                    <TableCell className="hidden text-right sm:table-cell">
                      <Delta percent={ret.percent} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditing(bond)}
                          aria-label={`Edit ${bond.issuer} for ${clientName}`}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setPendingDelete(bond)}
                          aria-label={`Remove ${bond.issuer} from ${clientName}`}
                          className="hover:bg-loss-subtle hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>

            <TableFooter>
              <TableRow className="hover:bg-transparent">
                <TableCell className="text-[0.8125rem] font-semibold">
                  {rows.length} {rows.length === 1 ? "position" : "positions"}
                </TableCell>
                <TableCell />
                <TableCell className="num text-right text-[0.8125rem]">
                  {weightedCoupon === null ? "—" : formatRate(weightedCoupon)}
                </TableCell>
                <TableCell className="hidden md:table-cell" />
                <TableCell className="text-right text-[0.8125rem]">
                  <Money value={invested} />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <Money value={current} />
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  <Delta percent={totals.percent} />
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </div>

      {/* Create */}
      {creatingFor ? (
        <BondFormDialog
          open
          onOpenChange={(open) => {
            if (!open) setCreatingFor(null);
          }}
          clientId={creatingFor}
          clientName={nameById.get(creatingFor) ?? "this client"}
        />
      ) : null}

      {/* Edit */}
      {editing ? (
        <BondFormDialog
          open={Boolean(editing)}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          clientId={editing.client_id}
          clientName={nameById.get(editing.client_id) ?? "this client"}
          bond={editing}
        />
      ) : null}

      {/* Delete confirmation */}
      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove this bond?</DialogTitle>
            <DialogDescription>
              {pendingDelete ? (
                <>
                  <span className="font-medium text-foreground">
                    {pendingDelete.issuer}
                  </span>{" "}
                  will be removed from{" "}
                  <span className="font-medium text-foreground">
                    {nameById.get(pendingDelete.client_id) ?? "this client"}
                  </span>
                  &rsquo;s portfolio. Their bond totals will be recalculated. This
                  cannot be undone.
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
                  Remove bond
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Adding a bond always needs a client. When the view is already filtered to
 * one, go straight to the form; otherwise ask which account first.
 */
function AddBondButton({
  clients,
  presetClientId,
  onPick,
}: {
  clients: BondClientOption[];
  presetClientId: string | null;
  onPick: (clientId: string) => void;
}) {
  const [chooserOpen, setChooserOpen] = React.useState(false);
  const [choice, setChoice] = React.useState<string>("");

  if (clients.length === 0) {
    return (
      <Button size="sm" disabled title="Provision a client account first">
        <Plus className="size-4" aria-hidden />
        Add bond
      </Button>
    );
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => {
          if (presetClientId) {
            onPick(presetClientId);
          } else {
            setChoice("");
            setChooserOpen(true);
          }
        }}
      >
        <Plus className="size-4" aria-hidden />
        Add bond
      </Button>

      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Which client?</DialogTitle>
            <DialogDescription>
              Choose the account this bond or debenture belongs to.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 px-5 py-4">
            <Label htmlFor="bond-client">Client</Label>
            <Select value={choice} onValueChange={setChoice}>
              <SelectTrigger id="bond-client">
                <SelectValue placeholder="Select a client" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.full_name}
                    <Badge variant="outline" className="ml-2">
                      {client.email}
                    </Badge>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setChooserOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!choice}
              onClick={() => {
                setChooserOpen(false);
                onPick(choice);
              }}
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
