"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MarketSnapshot } from "@/lib/market";

const POLL_MS = 30_000;

function QuoteItem({
  name,
  last,
  change,
  changePercent,
}: MarketSnapshot["quotes"][number]) {
  const direction = changePercent > 0 ? "gain" : changePercent < 0 ? "loss" : "flat";
  const Icon = direction === "gain" ? ArrowUpRight : direction === "loss" ? ArrowDownRight : Minus;

  return (
    <div className="flex shrink-0 items-baseline gap-2">
      <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-white/60">
        {name}
      </span>
      <span className="num text-[0.8125rem] font-semibold text-white">
        {last.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
      <span
        className={cn(
          "num inline-flex items-baseline gap-0.5 text-[0.75rem] font-medium",
          direction === "gain" && "text-emerald-300",
          direction === "loss" && "text-rose-300",
          direction === "flat" && "text-white/50",
        )}
      >
        <Icon className="size-3 self-center" aria-hidden />
        {change >= 0 ? "+" : "-"}
        {Math.abs(change).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
        <span className="text-white/45">
          ({changePercent >= 0 ? "+" : ""}
          {changePercent.toFixed(2)}%)
        </span>
      </span>
    </div>
  );
}

export function MarketTicker({ initial }: { initial: MarketSnapshot }) {
  const [snapshot, setSnapshot] = React.useState(initial);

  React.useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch("/api/market", { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as MarketSnapshot;
        if (!cancelled) setSnapshot(next);
      } catch {
        // A dropped poll is not worth surfacing; the last snapshot stays on screen.
      }
    }

    const id = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const asOf = new Date(snapshot.asOf).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="border-b border-white/10 bg-primary">
      <div
        className="scrollbar-thin flex h-9 items-center gap-6 overflow-x-auto px-4 sm:px-6"
        aria-label="Indian market indices"
      >
        {snapshot.quotes.map((quote) => (
          <QuoteItem key={quote.symbol} {...quote} />
        ))}

        <div className="ml-auto flex shrink-0 items-center gap-2 pl-4">
          {snapshot.source === "simulated" ? (
            <span
              className="rounded border border-white/20 px-1.5 py-px text-[0.625rem] font-medium uppercase tracking-wide text-white/60"
              title="Demo feed. Replace fetchIndexQuotes() in src/lib/market.ts with a live provider."
            >
              Simulated
            </span>
          ) : null}
          <span className="num text-[0.6875rem] text-white/50">{asOf} IST</span>
        </div>
      </div>
    </div>
  );
}
