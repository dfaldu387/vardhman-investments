/**
 * Market index feed.
 *
 * The portal ships with a *simulated* feed so the ticker is never empty in a
 * fresh environment. It is deliberately isolated behind `fetchIndexQuotes()`:
 * swap the body for a real provider (NSE/BSE vendor, Kite, Dhan, Upstox …) and
 * nothing else in the app changes.
 *
 * The UI labels the feed as simulated while `source === "simulated"` — figures
 * that look live but are not would be worse than no ticker at all.
 */

export type MarketStatus = "open" | "pre-open" | "closed" | "weekend" | "holiday";

export interface IndexQuote {
  symbol: string;
  name: string;
  last: number;
  change: number;
  changePercent: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
}

export interface MarketSnapshot {
  quotes: IndexQuote[];
  asOf: string;
  source: "simulated" | "live";
  status: MarketStatus;
  /** Human sentence for the tooltip, e.g. "Opens 09:15 IST tomorrow". */
  statusLabel: string;
}

interface IndexSeed {
  symbol: string;
  name: string;
  previousClose: number;
  /** Typical intraday swing, as a fraction of the level. */
  volatility: number;
}

const INDICES: IndexSeed[] = [
  { symbol: "NIFTY50", name: "Nifty 50", previousClose: 24_180.35, volatility: 0.006 },
  { symbol: "SENSEX", name: "Sensex", previousClose: 79_640.2, volatility: 0.0055 },
  { symbol: "BANKNIFTY", name: "Bank Nifty", previousClose: 52_310.6, volatility: 0.0075 },
];

/** How often the simulated walk advances. The client polls on the same beat. */
export const TICK_MS = 5_000;

/** NSE/BSE regular session, in IST minutes from midnight. */
const SESSION_START = 9 * 60 + 15; // 09:15
const SESSION_END = 15 * 60 + 30; // 15:30
const PRE_OPEN_START = 9 * 60; // 09:00

/** Current wall-clock in Asia/Kolkata, independent of the server's own zone. */
function istNow(at: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(at);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = get("weekday");
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));

  return { weekday, minutes };
}

export function marketStatus(at: Date = new Date()): {
  status: MarketStatus;
  statusLabel: string;
} {
  const { weekday, minutes } = istNow(at);

  if (weekday === "Sat" || weekday === "Sun") {
    return { status: "weekend", statusLabel: "Closed for the weekend · opens Monday 09:15 IST" };
  }
  if (minutes >= SESSION_START && minutes <= SESSION_END) {
    return { status: "open", statusLabel: "Regular session · closes 15:30 IST" };
  }
  if (minutes >= PRE_OPEN_START && minutes < SESSION_START) {
    return { status: "pre-open", statusLabel: "Pre-open session · regular trading from 09:15 IST" };
  }
  return {
    status: "closed",
    statusLabel:
      minutes < PRE_OPEN_START
        ? "Closed · opens 09:15 IST"
        : "Closed · opens 09:15 IST tomorrow",
  };
}

/**
 * Smooth, deterministic random walk.
 *
 * Three incommensurable sine waves give a path that drifts like a price series
 * instead of jumping, and being a pure function of the tick index means the
 * server render and the client's first poll agree.
 */
function walk(tick: number, offset: number): number {
  return (
    0.55 * Math.sin(tick * 0.17 + offset) +
    0.3 * Math.sin(tick * 0.41 + offset * 2.3) +
    0.15 * Math.sin(tick * 0.93 + offset * 5.1)
  );
}

function simulate(tick: number): IndexQuote[] {
  return INDICES.map((index, i) => {
    const offset = i * 2.4;
    const drift = walk(tick, offset);
    const changePercent = Number((drift * index.volatility * 100).toFixed(2));
    const change = Number(((index.previousClose * changePercent) / 100).toFixed(2));
    const last = Number((index.previousClose + change).toFixed(2));

    // Envelope of the walk so far, so high/low are consistent with the path.
    let high = last;
    let low = last;
    for (let t = Math.max(0, tick - 180); t <= tick; t += 6) {
      const v = index.previousClose * (1 + (walk(t, offset) * index.volatility));
      if (v > high) high = v;
      if (v < low) low = v;
    }

    return {
      symbol: index.symbol,
      name: index.name,
      last,
      change,
      changePercent,
      previousClose: index.previousClose,
      dayHigh: Number(high.toFixed(2)),
      dayLow: Number(low.toFixed(2)),
    };
  });
}

export async function fetchIndexQuotes(): Promise<MarketSnapshot> {
  const { status, statusLabel } = marketStatus();

  // --- Replace from here to plug in a live provider -------------------------
  // const res = await fetch(process.env.MARKET_FEED_URL!, {
  //   headers: { Authorization: `Bearer ${process.env.MARKET_FEED_TOKEN}` },
  //   cache: "no-store",
  // });
  // return { quotes: mapVendorPayload(await res.json()), asOf: new Date().toISOString(),
  //          source: "live", status, statusLabel };
  // --- to here --------------------------------------------------------------

  // The demo feed keeps moving outside market hours so the ticker is never a
  // dead strip during a review. It is labelled "Simulated" throughout, so this
  // never reads as a claim about real prices; a live feed freezes correctly
  // because the provider stops publishing.
  const tick = Math.floor(Date.now() / TICK_MS);

  return {
    quotes: simulate(tick),
    asOf: new Date().toISOString(),
    source: "simulated",
    status,
    statusLabel,
  };
}
