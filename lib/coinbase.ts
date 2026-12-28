import type { Candle, Coin, Interval } from "./markets";

const CACHE_MS = 10_000;
const cache = new Map<string, { expires: number; candles: Promise<Candle[]> }>();

// Coinbase rows are [time, low, high, open, close, volume], newest first.
type Row = [number, number, number, number, number, number];

async function fetchCandles(symbol: string, seconds: number): Promise<Candle[]> {
  const res = await fetch(
    `https://api.exchange.coinbase.com/products/${symbol}-USD/candles?granularity=${seconds}`,
    {
      headers: { "User-Agent": "crypto-candles" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) throw new Error(`Coinbase responded with ${res.status}`);
  const rows = (await res.json()) as Row[];
  return rows
    .map(([time, low, high, open, close, volume]) => ({ time, open, high, low, close, volume }))
    .sort((a, b) => a.time - b.time);
}

/** Shares one upstream request between visitors for a few seconds, to stay inside rate limits. */
export function getCandles(coin: Coin, interval: Interval): Promise<Candle[]> {
  const key = `${coin.symbol}:${interval.id}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.candles;

  const candles = fetchCandles(coin.symbol, interval.seconds);
  cache.set(key, { expires: Date.now() + CACHE_MS, candles });
  // Don't keep failures around: the next request should try again.
  candles.catch(() => {
    if (cache.get(key)?.candles === candles) cache.delete(key);
  });
  return candles;
}
