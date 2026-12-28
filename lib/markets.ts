export interface Candle {
  /** Start of the candle, in Unix seconds (UTC). */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Coin {
  symbol: string;
  name: string;
  /** How many decimal places prices are shown with. */
  decimals: number;
}

/** Shown first, before the full coin list has loaded. */
export const DEFAULT_COIN: Coin = { symbol: "BTC", name: "Bitcoin", decimals: 2 };

/** Coinbase only supports these candle sizes. */
export const INTERVALS = [
  { id: "1m", label: "1 minute", seconds: 60 },
  { id: "5m", label: "5 minutes", seconds: 300 },
  { id: "15m", label: "15 minutes", seconds: 900 },
  { id: "1h", label: "1 hour", seconds: 3600 },
  { id: "6h", label: "6 hours", seconds: 21600 },
  { id: "1d", label: "1 day", seconds: 86400 },
] as const;

export type Interval = (typeof INTERVALS)[number];
