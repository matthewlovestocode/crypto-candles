import type { Candle, Coin, Interval } from "./markets";

// Coinbase rows are [time, low, high, open, close, volume], newest first.
type Row = [number, number, number, number, number, number];

/** Loads recent candles, oldest first. Coinbase's public market data needs no API key. */
export async function getCandles(
  coin: Coin,
  interval: Interval,
  signal: AbortSignal,
): Promise<Candle[]> {
  const res = await fetch(
    `https://api.exchange.coinbase.com/products/${coin.symbol}-USD/candles?granularity=${interval.seconds}`,
    // Coinbase allows caching for minutes, which would freeze the live price.
    { cache: "no-store", signal },
  );
  if (!res.ok) throw new Error(`Coinbase responded with ${res.status}`);
  const rows = (await res.json()) as Row[];
  return rows
    .map(([time, low, high, open, close, volume]) => ({ time, open, high, low, close, volume }))
    .sort((a, b) => a.time - b.time);
}
