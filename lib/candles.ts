import type { Trade } from "./live";
import type { Candle } from "./markets";

/** Adds trades to the newest candle, starting new candles as time passes. */
export function applyTrades(candles: Candle[], trades: Trade[], seconds: number): Candle[] {
  const next = [...candles];
  for (const { time: tradeTime, price, size } of trades) {
    const time = Math.floor(tradeTime / seconds) * seconds;
    const last = next.at(-1);
    if (!last || time > last.time) {
      next.push({ time, open: price, high: price, low: price, close: price, volume: size });
    } else if (time === last.time) {
      next[next.length - 1] = {
        ...last,
        high: Math.max(last.high, price),
        low: Math.min(last.low, price),
        close: price,
        volume: last.volume + size,
      };
    }
  }
  return next;
}

/**
 * Takes freshly loaded candles without going back in time. The loaded copy can be some seconds
 * old, so for the newest candle the live price wins.
 */
export function mergeLoaded(loaded: Candle[], live: Candle[]): Candle[] {
  const newest = loaded.at(-1);
  if (!newest) return live;
  const merged = loaded.slice(0, -1);
  const current = live.find((c) => c.time === newest.time);
  merged.push(
    current
      ? {
          ...newest,
          high: Math.max(newest.high, current.high),
          low: Math.min(newest.low, current.low),
          close: current.close,
          volume: Math.max(newest.volume, current.volume),
        }
      : newest,
  );
  return [...merged, ...live.filter((c) => c.time > newest.time)];
}
