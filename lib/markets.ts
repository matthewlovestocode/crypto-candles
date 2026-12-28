export interface Candle {
  /** Start of the candle, in Unix seconds (UTC). */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** `decimals` is how many decimal places prices are shown with. */
export const COINS = [
  { symbol: "BTC", name: "Bitcoin", decimals: 2 },
  { symbol: "ETH", name: "Ethereum", decimals: 2 },
  { symbol: "SOL", name: "Solana", decimals: 2 },
  { symbol: "XRP", name: "XRP", decimals: 4 },
  { symbol: "DOGE", name: "Dogecoin", decimals: 5 },
  { symbol: "ADA", name: "Cardano", decimals: 5 },
  { symbol: "LTC", name: "Litecoin", decimals: 3 },
  { symbol: "LINK", name: "Chainlink", decimals: 3 },
  { symbol: "AVAX", name: "Avalanche", decimals: 3 },
] as const;

/** Coinbase only supports these candle sizes. */
export const INTERVALS = [
  { id: "1m", label: "1 minute", seconds: 60 },
  { id: "5m", label: "5 minutes", seconds: 300 },
  { id: "15m", label: "15 minutes", seconds: 900 },
  { id: "1h", label: "1 hour", seconds: 3600 },
  { id: "6h", label: "6 hours", seconds: 21600 },
  { id: "1d", label: "1 day", seconds: 86400 },
] as const;

export type Coin = (typeof COINS)[number];
export type Interval = (typeof INTERVALS)[number];
