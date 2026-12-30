import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatINR, formatINRCompact, formatPercent } from "@/lib/format";

/**
 * Monetary display. `compact` switches to the lakh/crore convention with the
 * unit set beside the value; the precise amount stays available as a title so
 * nothing is lost to rounding.
 */
export function Money({
  value,
  compact = false,
  className,
}: {
  value: number | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    const { value: amount, unit, full } = formatINRCompact(value);
    return (
      <span className={cn("num", className)} title={full}>
        {amount}
        {unit ? (
          <span className="ml-1 text-[0.72em] font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </span>
    );
  }
  return (
    <span className={cn("num", className)}>{formatINR(value)}</span>
  );
}

/**
 * Signed return. Emerald and rose are reserved for direction and are always
 * paired with an arrow and an explicit sign, so colour is never the only cue.
 */
export function Delta({
  percent,
  absolute,
  className,
  showAmount = false,
  size = "sm",
}: {
  percent: number | null | undefined;
  absolute?: number | null;
  className?: string;
  showAmount?: boolean;
  size?: "sm" | "md";
}) {
  if (percent === null || percent === undefined || Number.isNaN(percent)) {
    return <span className={cn("text-muted-foreground num", className)}>—</span>;
  }

  const direction = percent > 0.005 ? "gain" : percent < -0.005 ? "loss" : "flat";
  const Icon = direction === "gain" ? ArrowUpRight : direction === "loss" ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium tabular-nums",
        size === "md" ? "text-sm" : "text-[0.8125rem]",
        direction === "gain" && "text-gain",
        direction === "loss" && "text-loss",
        direction === "flat" && "text-muted-foreground",
        className,
      )}
    >
      <Icon className={size === "md" ? "size-4" : "size-3.5"} aria-hidden />
      <span className="num">{formatPercent(percent, { signed: true })}</span>
      {showAmount && absolute !== null && absolute !== undefined ? (
        <span className="num font-normal text-muted-foreground">
          ({absolute >= 0 ? "+" : "-"}
          {formatINR(Math.abs(absolute)).replace("₹", "₹")})
        </span>
      ) : null}
    </span>
  );
}

/** XIRR reads as a rate, not a gain — never signed unless negative. */
export function Xirr({
  value,
  className,
}: {
  value: number | null | undefined;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return <span className={cn("num text-muted-foreground", className)}>—</span>;
  }
  return (
    <span
      className={cn(
        "num font-medium",
        value < 0 ? "text-loss" : "text-foreground",
        className,
      )}
    >
      {formatPercent(value)}
    </span>
  );
}
