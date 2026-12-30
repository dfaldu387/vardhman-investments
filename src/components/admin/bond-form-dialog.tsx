"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Save } from "lucide-react";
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
import { Money } from "@/components/data/figure";
import { createBondAction, updateBondAction } from "@/server/actions/bonds";
import type { BondHolding } from "@/types/database";

interface BondFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  clientName: string;
  /** Present when editing; absent when creating. */
  bond?: BondHolding | null;
  onSaved?: () => void;
}

interface FormValues {
  issuer: string;
  couponRate: string;
  maturityDate: string;
  investedAmount: string;
  currentValue: string;
}

const EMPTY: FormValues = {
  issuer: "",
  couponRate: "",
  maturityDate: "",
  investedAmount: "",
  currentValue: "",
};

function toValues(bond: BondHolding | null | undefined): FormValues {
  if (!bond) return EMPTY;
  return {
    issuer: bond.issuer,
    couponRate: String(bond.coupon_rate),
    maturityDate: bond.maturity_date.slice(0, 10),
    investedAmount: String(bond.invested_amount),
    currentValue: String(bond.current_value),
  };
}

export function BondFormDialog({
  open,
  onOpenChange,
  clientId,
  clientName,
  bond,
  onSaved,
}: BondFormDialogProps) {
  const router = useRouter();
  const isEdit = Boolean(bond);

  const [values, setValues] = React.useState<FormValues>(() => toValues(bond));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  // Reset whenever the dialog opens so a previous edit never leaks in.
  React.useEffect(() => {
    if (open) {
      setValues(toValues(bond));
      setErrors({});
      setFormError(null);
    }
  }, [open, bond]);

  function set<K extends keyof FormValues>(key: K, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const payload = {
      clientId,
      issuer: values.issuer,
      couponRate: values.couponRate,
      maturityDate: values.maturityDate,
      investedAmount: values.investedAmount,
      currentValue: values.currentValue,
    };

    startTransition(async () => {
      const result = bond
        ? await updateBondAction({ ...payload, bondId: bond.id })
        : await createBondAction(payload);

      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? null : result.error);
        if (result.fieldErrors) setFormError(result.error);
        return;
      }

      toast.success(isEdit ? "Bond updated" : "Bond added", {
        description: `${values.issuer} · ${clientName}`,
      });
      onOpenChange(false);
      onSaved?.();
      router.refresh();
    });
  }

  const invested = Number(values.investedAmount);
  const current = Number(values.currentValue);
  const showPreview =
    Number.isFinite(invested) && Number.isFinite(current) && invested > 0 && current > 0;
  const gainPercent = showPreview ? ((current - invested) / invested) * 100 : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit bond" : "Add bond or debenture"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Updating" : "Recording"} a fixed income position for{" "}
            <span className="font-medium text-foreground">{clientName}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="contents">
          <div className="scrollbar-thin space-y-4 overflow-y-auto px-5 py-4">
            {formError ? (
              <p role="alert" className="rounded-md bg-loss-subtle px-3 py-2 text-[0.8125rem] text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="issuer">Issuer</Label>
              <Input
                id="issuer"
                value={values.issuer}
                onChange={(e) => set("issuer", e.target.value)}
                placeholder="REC Limited — Series 2031"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.issuer)}
                aria-describedby={errors.issuer ? "issuer-error" : undefined}
              />
              {errors.issuer ? (
                <p id="issuer-error" className="text-xs text-destructive">
                  {errors.issuer}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="couponRate">Coupon rate (% p.a.)</Label>
                <Input
                  id="couponRate"
                  className="num"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="100"
                  value={values.couponRate}
                  onChange={(e) => set("couponRate", e.target.value)}
                  placeholder="7.68"
                  required
                  aria-invalid={Boolean(errors.couponRate)}
                  aria-describedby={errors.couponRate ? "coupon-error" : undefined}
                />
                {errors.couponRate ? (
                  <p id="coupon-error" className="text-xs text-destructive">
                    {errors.couponRate}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="maturityDate">Maturity date</Label>
                <Input
                  id="maturityDate"
                  className="num"
                  type="date"
                  value={values.maturityDate}
                  onChange={(e) => set("maturityDate", e.target.value)}
                  required
                  aria-invalid={Boolean(errors.maturityDate)}
                  aria-describedby={errors.maturityDate ? "maturity-error" : undefined}
                />
                {errors.maturityDate ? (
                  <p id="maturity-error" className="text-xs text-destructive">
                    {errors.maturityDate}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="investedAmount">Amount invested (₹)</Label>
                <Input
                  id="investedAmount"
                  className="num"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={values.investedAmount}
                  onChange={(e) => set("investedAmount", e.target.value)}
                  placeholder="2000000"
                  required
                  aria-invalid={Boolean(errors.investedAmount)}
                  aria-describedby={errors.investedAmount ? "invested-error" : undefined}
                />
                {errors.investedAmount ? (
                  <p id="invested-error" className="text-xs text-destructive">
                    {errors.investedAmount}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="currentValue">Current value (₹)</Label>
                <Input
                  id="currentValue"
                  className="num"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={values.currentValue}
                  onChange={(e) => set("currentValue", e.target.value)}
                  placeholder="2184000"
                  required
                  aria-invalid={Boolean(errors.currentValue)}
                  aria-describedby={errors.currentValue ? "current-error" : undefined}
                />
                {errors.currentValue ? (
                  <p id="current-error" className="text-xs text-destructive">
                    {errors.currentValue}
                  </p>
                ) : null}
              </div>
            </div>

            {showPreview ? (
              <p className="flex items-baseline justify-between gap-3 rounded-md border border-border bg-secondary/60 px-3 py-2 text-[0.8125rem]">
                <span className="text-muted-foreground">Unrealised gain</span>
                <span className="flex items-baseline gap-2">
                  <Money value={current - invested} className="font-medium" />
                  <span className="num text-muted-foreground">
                    ({gainPercent !== null && gainPercent >= 0 ? "+" : ""}
                    {gainPercent?.toFixed(2)}%)
                  </span>
                </span>
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Saving…
                </>
              ) : isEdit ? (
                <>
                  <Save className="size-4" aria-hidden />
                  Save changes
                </>
              ) : (
                <>
                  <Plus className="size-4" aria-hidden />
                  Add bond
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
