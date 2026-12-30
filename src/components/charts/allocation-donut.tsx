"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { PieChart as PieIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { formatINR, formatINRCompact, formatPercent } from "@/lib/format";

/**
 * Asset allocation donut.
 *
 * Colour is bound to the slice *key*, never to its rank, so hiding a category
 * (a revoked permission, say) never repaints the categories that remain.
 * The palette is the validated 3-slot categorical set — blue / orange / aqua —
 * which clears the all-pairs CVD and normal-vision floors on a white surface.
 * Two of those slots sit under 3:1 contrast against white, so the relief rule
 * applies: every slice is also named and valued in the figures list beside the
 * chart, and identity never rests on colour alone.
 */

export type AllocationKey = "mf_cams" | "mf_kfintech" | "bonds";

const SLICE_COLOR: Record<AllocationKey, string> = {
  mf_cams: "var(--color-series-1)",
  mf_kfintech: "var(--color-series-2)",
  bonds: "var(--color-series-3)",
};

export interface AllocationSlice {
  key: AllocationKey;
  name: string;
  value: number;
}

interface AllocationDonutProps {
  slices: AllocationSlice[];
  /** Total shown at the centre. Defaults to the sum of the slices. */
  total?: number;
  totalLabel?: string;
  className?: string;
  size?: "sm" | "md";
}

interface TooltipPayloadItem {
  payload?: AllocationSlice & { share: number };
}

function AllocationTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  const slice = active ? payload?.[0]?.payload : undefined;
  if (!slice) return null;

  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-2 shadow-overlay">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-[2px]"
          style={{ backgroundColor: SLICE_COLOR[slice.key] }}
        />
        <span className="text-xs font-medium text-foreground">{slice.name}</span>
      </div>
      <p className="num mt-1 text-sm font-semibold text-foreground">
        {formatINR(slice.value)}
      </p>
      <p className="num text-xs text-muted-foreground">
        {formatPercent(slice.share)} of portfolio
      </p>
    </div>
  );
}

export function AllocationDonut({
  slices,
  total,
  totalLabel = "Total value",
  className,
  size = "md",
}: AllocationDonutProps) {
  const visible = slices.filter((s) => s.value > 0);
  const sum = total ?? visible.reduce((acc, s) => acc + s.value, 0);

  const data = React.useMemo(
    () =>
      visible.map((s) => ({
        ...s,
        share: sum > 0 ? (s.value / sum) * 100 : 0,
      })),
    [visible, sum],
  );

  if (data.length === 0 || sum <= 0) {
    return (
      <EmptyState
        icon={PieIcon}
        title="No allocation to show"
        description="This portfolio has no holdings in the categories currently visible."
        className={className}
      />
    );
  }

  const dim = size === "sm" ? 164 : 196;
  const hero = formatINRCompact(sum);

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6",
        className,
      )}
    >
      <div className="relative shrink-0" style={{ width: dim, height: dim }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              content={<AllocationTooltip />}
              cursor={false}
              wrapperStyle={{ outline: "none" }}
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="64%"
              outerRadius="100%"
              paddingAngle={data.length > 1 ? 2 : 0}
              startAngle={90}
              endAngle={-270}
              stroke="var(--color-card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((slice) => (
                <Cell key={slice.key} fill={SLICE_COLOR[slice.key]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-muted-foreground">
            {totalLabel}
          </span>
          <span className="num mt-0.5 text-xl font-semibold leading-tight tracking-tight">
            {hero.value}
            {hero.unit ? (
              <span className="ml-1 text-sm font-medium text-muted-foreground">{hero.unit}</span>
            ) : null}
          </span>
        </div>
      </div>

      {/* Figures list — doubles as the legend and as the relief for the two
          low-contrast slots, so no value is read from colour alone. */}
      <ul className="w-full min-w-0 space-y-2.5">
        {data.map((slice) => (
          <li key={slice.key} className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: SLICE_COLOR[slice.key] }}
            />
            <span className="min-w-0 flex-1 truncate text-[0.8125rem] text-foreground">
              {slice.name}
            </span>
            <span className="num shrink-0 text-[0.8125rem] font-medium text-foreground">
              {formatINRCompact(slice.value).value}
              {formatINRCompact(slice.value).unit ? (
                <span className="ml-0.5 text-muted-foreground">
                  {formatINRCompact(slice.value).unit}
                </span>
              ) : null}
            </span>
            <span className="num w-12 shrink-0 text-right text-[0.8125rem] tabular-nums text-muted-foreground">
              {formatPercent(slice.share)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
