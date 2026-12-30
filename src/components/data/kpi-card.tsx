import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Money, Delta } from "@/components/data/figure";
import { Skeleton } from "@/components/ui/skeleton";

export interface KpiCardProps {
  label: string;
  value: number | null;
  /** Rendered under the value, e.g. "Across 6 client portfolios". */
  caption?: string;
  /**
   * Comparison against a *named* baseline. No bare trend arrows: the baseline
   * is always stated so the reader knows what the percentage is against.
   */
  delta?: { percent: number | null; absolute: number; baselineLabel: string };
  icon?: LucideIcon;
  /** Shown instead of the money figure (e.g. a plain count). */
  displayValue?: string;
  className?: string;
}

export function KpiCard({
  label,
  value,
  caption,
  delta,
  icon: Icon,
  displayValue,
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.8125rem] font-medium text-muted-foreground">{label}</p>
        {Icon ? (
          <Icon className="size-4 shrink-0 text-muted-foreground/70" aria-hidden />
        ) : null}
      </div>

      <div className="space-y-1.5">
        <p className="text-[1.75rem] font-semibold leading-none tracking-tight">
          {displayValue !== undefined ? (
            <span className="num">{displayValue}</span>
          ) : (
            <Money value={value} compact />
          )}
        </p>

        {delta ? (
          <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[0.8125rem]">
            <Delta percent={delta.percent} />
            <span className="text-muted-foreground">{delta.baselineLabel}</span>
          </p>
        ) : caption ? (
          <p className="text-[0.8125rem] text-muted-foreground">{caption}</p>
        ) : null}
      </div>
    </div>
  );
}

export function KpiCardSkeleton() {
  return (
    <div className="flex flex-col justify-between gap-6 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
      <Skeleton className="h-4 w-24" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-3.5 w-40" />
      </div>
    </div>
  );
}
