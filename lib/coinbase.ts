import type { Candle, Coin, Interval } from "./markets";
import type { Offers } from "./rules";

/** How often live prices are reloaded. */
export const REFRESH_MS = 15_000;

const API = "https://api.exchange.coinbase.com";

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API + path, init);
  if (!res.ok) throw new Error(`Coinbase responded with ${res.status}`);
  return (await res.json()) as T;
}

interface Product {
  id: string;
  base_currency: string;
  quote_currency: string;
  /** Smallest price step, such as "0.01". */
  quote_increment: string;
  status: string;
  trading_disabled: boolean;
}

type Stats = Record<string, { stats_24hour?: { last?: string; volume?: string } }>;

/** Every coin trading in USD on Coinbase, most traded in the last 24 hours first. */
export async function getCoins(): Promise<Coin[]> {
  const [products, currencies, stats] = await Promise.all([
    getJson<Product[]>("/products"),
    getJson<{ id: string; name: string }[]>("/currencies"),
    // Only used for ordering, so the list still works without it.
    getJson<Stats>("/products/stats").catch((): Stats => ({})),
  ]);
  const names = new Map(currencies.map((c) => [c.id, c.name]));
  // Coinbase says "Ether", but people search for "Ethereum".
  names.set("ETH", "Ethereum");
  const dollarVolume = (id: string) => {
    const day = stats[id]?.stats_24hour;
    return Number(day?.last ?? 0) * Number(day?.volume ?? 0) || 0;
  };

  return products
    .filter((p) => p.quote_currency === "USD" && p.status === "online" && !p.trading_disabled)
    .map((p) => ({
      volume: dollarVolume(p.id),
      coin: {
        symbol: p.base_currency,
        name: names.get(p.base_currency) ?? p.base_currency,
        decimals: p.quote_increment.split(".")[1]?.length ?? 0,
      },
    }))
    .sort((a, b) => b.volume - a.volume || a.coin.name.localeCompare(b.coin.name))
    .map(({ coin }) => coin);
}

/** Everyone currently offering to buy (bids) and sell (asks) a coin, best prices first. */
export async function getOrderBook(symbol: string): Promise<{ bids: Offers; asks: Offers }> {
  type Side = [price: string, size: string, orders: number][];
  const book = await getJson<{ bids: Side; asks: Side }>(
    `/products/${encodeURIComponent(symbol)}-USD/book?level=2`,
    { cache: "no-store", signal: AbortSignal.timeout(8_000) },
  );
  const offers = (side: Side): Offers => side.map(([price, size]) => [Number(price), Number(size)]);
  return { bids: offers(book.bids), asks: offers(book.asks) };
}

// Coinbase rows are [time, low, high, open, close, volume], newest first.
type Row = [number, number, number, number, number, number];

/** Loads recent candles, oldest first. Coinbase's public market data needs no API key. */
export async function getCandles(
  coin: Coin,
  interval: Interval,
  signal: AbortSignal,
): Promise<Candle[]> {
  // Coinbase's CDN keeps each URL for 5 minutes, which would freeze the live price. Changing the
  // URL once per refresh gets current data while visitors can still share a cached copy.
  const refresh = Math.floor(Date.now() / REFRESH_MS);
  const rows = await getJson<Row[]>(
    `/products/${coin.symbol}-USD/candles?granularity=${interval.seconds}&refresh=${refresh}`,
    { cache: "no-store", signal },
  );
  return rows
    .map(([time, low, high, open, close, volume]) => ({ time, open, high, low, close, volume }))
    .sort((a, b) => a.time - b.time);
}
