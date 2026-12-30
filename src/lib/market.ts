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

export interface IndexQuote {
  symbol: string;
  name: string;
  last: number;
  change: number;
  changePercent: number;
}

export interface MarketSnapshot {
  quotes: IndexQuote[];
  asOf: string;
  source: "simulated" | "live";
}

interface IndexSeed {
  symbol: string;
  name: string;
  base: number;
  /** Typical intraday swing, as a fraction of the level. */
  volatility: number;
}

const INDICES: IndexSeed[] = [
  { symbol: "NIFTY50", name: "Nifty 50", base: 24_180, volatility: 0.006 },
  { symbol: "SENSEX", name: "Sensex", base: 79_640, volatility: 0.0055 },
  { symbol: "BANKNIFTY", name: "Bank Nifty", base: 52_310, volatility: 0.0075 },
];

/** Deterministic per 30-second bucket, so server and client agree on a value. */
function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function simulate(bucket: number): IndexQuote[] {
  return INDICES.map((index, i) => {
    const drift = (pseudoRandom(bucket + i * 97) - 0.5) * 2;
    const changePercent = Number((drift * index.volatility * 100).toFixed(2));
    const change = Number(((index.base * changePercent) / 100).toFixed(2));
    return {
      symbol: index.symbol,
      name: index.name,
      last: Number((index.base + change).toFixed(2)),
      change,
      changePercent,
    };
  });
}

export async function fetchIndexQuotes(): Promise<MarketSnapshot> {
  // --- Replace from here to plug in a live provider -------------------------
  // const res = await fetch(process.env.MARKET_FEED_URL!, {
  //   headers: { Authorization: `Bearer ${process.env.MARKET_FEED_TOKEN}` },
  //   next: { revalidate: 15 },
  // });
  // return { quotes: mapVendorPayload(await res.json()), asOf: new Date().toISOString(), source: "live" };
  // --- to here --------------------------------------------------------------

  const bucket = Math.floor(Date.now() / 30_000);
  return {
    quotes: simulate(bucket),
    asOf: new Date().toISOString(),
    source: "simulated",
  };
}
