"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { TICK_MS, type IndexQuote, type MarketSnapshot } from "@/lib/market";

const inr = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Flashes green/red for a beat whenever the printed level changes. */
function useTickFlash(value: number) {
  const previous = React.useRef(value);
  const [flash, setFlash] = React.useState<"up" | "down" | null>(null);

  React.useEffect(() => {
    if (value === previous.current) return;
    const direction = value > previous.current ? "up" : "down";
    previous.current = value;
    setFlash(direction);
    const id = setTimeout(() => setFlash(null), 900);
    return () => clearTimeout(id);
  }, [value]);

  return flash;
}

function QuoteItem({ quote }: { quote: IndexQuote }) {
  const { name, last, change, changePercent, dayHigh, dayLow, previousClose } = quote;
  const flash = useTickFlash(last);
  const direction = changePercent > 0 ? "gain" : changePercent < 0 ? "loss" : "flat";
  const Icon = direction === "gain" ? ArrowUpRight : direction === "loss" ? ArrowDownRight : Minus;

  return (
    <div
      className={cn(
        "flex shrink-0 items-baseline gap-2 rounded px-1.5 py-0.5",
        flash === "up" && "animate-tick-up",
        flash === "down" && "animate-tick-down",
      )}
      title={`${name} — previous close ${inr.format(previousClose)} · day range ${inr.format(
        dayLow,
      )}–${inr.format(dayHigh)}`}
    >
      <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-white/55">
        {name}
      </span>
      <span className="num text-[0.8125rem] font-semibold text-white">
        {inr.format(last)}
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
        {inr.format(Math.abs(change))}
        <span className="text-white/45">
          ({changePercent >= 0 ? "+" : ""}
          {changePercent.toFixed(2)}%)
        </span>
      </span>
    </div>
  );
}

const STATUS_STYLE: Record<MarketSnapshot["status"], { dot: string; label: string }> = {
  open: { dot: "bg-emerald-400", label: "Open" },
  "pre-open": { dot: "bg-amber-400", label: "Pre-open" },
  closed: { dot: "bg-white/35", label: "Closed" },
  weekend: { dot: "bg-white/35", label: "Closed" },
  holiday: { dot: "bg-white/35", label: "Holiday" },
};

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
        // A dropped poll is not worth surfacing; the last snapshot stays up.
      }
    }

    // Poll on the same beat the feed advances on, and pause while the tab is
    // hidden so a backgrounded portal is not making requests all day.
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (id === undefined) id = setInterval(poll, TICK_MS);
    };
    const stop = () => {
      if (id !== undefined) {
        clearInterval(id);
        id = undefined;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void poll();
        start();
      } else {
        stop();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const asOf = new Date(snapshot.asOf).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });

  const status = STATUS_STYLE[snapshot.status];

  return (
    <div className="shrink-0 border-b border-white/10 bg-chrome">
      <div
        className="scrollbar-thin flex h-9 items-center gap-4 overflow-x-auto px-3 sm:px-5"
        aria-label="Indian market indices"
        aria-live="off"
      >
        {snapshot.quotes.map((quote) => (
          <QuoteItem key={quote.symbol} quote={quote} />
        ))}

        <div className="ml-auto flex shrink-0 items-center gap-2.5 pl-4">
          <span
            className="flex items-center gap-1.5 text-[0.6875rem] font-medium text-white/60"
            title={snapshot.statusLabel}
          >
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                status.dot,
                snapshot.status === "open" && "animate-pulse",
              )}
            />
            {status.label}
          </span>

          {snapshot.source === "simulated" ? (
            <span
              className="hidden rounded border border-white/20 px-1.5 py-px text-[0.625rem] font-medium uppercase tracking-wide text-white/55 sm:inline"
              title="Demo feed. Replace fetchIndexQuotes() in src/lib/market.ts with a live provider."
            >
              Simulated
            </span>
          ) : null}

          <span className="num hidden text-[0.6875rem] text-white/45 md:inline">
            {asOf} IST
          </span>
        </div>
      </div>
    </div>
  );
}
