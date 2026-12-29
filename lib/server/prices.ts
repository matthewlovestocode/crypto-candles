import { getCoins } from "../coinbase";
import { streamPrices } from "../live";

const COINS_CACHE_MS = 10 * 60_000;
/** How long to wait for the first price of a coin nobody has asked about yet. */
const FIRST_PRICE_MS = 4_000;
/** Prices this long after the feed dropped are too old to use. */
const STALE_MS = 60_000;
/** Stop listening when nobody has needed a price for this long. */
const IDLE_MS = 5 * 60_000;

let coinSymbols: { expires: number; symbols: Promise<Set<string>> } | null = null;

export function tradableCoins(): Promise<Set<string>> {
  if (!coinSymbols || coinSymbols.expires < Date.now()) {
    const entry = {
      expires: Date.now() + COINS_CACHE_MS,
      symbols: getCoins().then((coins) => new Set(coins.map((c) => c.symbol))),
    };
    coinSymbols = entry;
    entry.symbols.catch(() => {
      if (coinSymbols === entry) coinSymbols = null;
    });
  }
  return coinSymbols.symbols;
}

interface PriceBook {
  prices: Map<string, number>;
  symbols: Set<string>;
  /** When the feed was last known to work. */
  liveAt: number;
  live: boolean;
  waiting: Set<() => void>;
  stop: (() => void) | null;
  idle: ReturnType<typeof setTimeout> | undefined;
}

// On globalThis because Next.js can load this module more than once in the same process.
const shared = globalThis as unknown as { priceBook?: PriceBook };
const book = (shared.priceBook ??= {
  prices: new Map(),
  symbols: new Set(),
  liveAt: 0,
  live: false,
  waiting: new Set(),
  stop: null,
  idle: undefined,
});

function listen() {
  book.stop?.();
  book.stop = streamPrices([...book.symbols], {
    onLive: (live) => {
      if (live || book.live) book.liveAt = Date.now();
      book.live = live;
    },
    onPrice: (symbol, price) => {
      book.prices.set(symbol, price);
      book.waiting.forEach((check) => check());
    },
  });
}

function stopListening() {
  book.stop?.();
  book.stop = null;
  book.live = false;
  book.symbols.clear();
  book.prices.clear();
}

/** What each coin could be sold for right now. Coins without a current price are left out. */
export async function getBids(coins: string[]): Promise<Record<string, number>> {
  if (coins.length === 0) return {};
  // Asking the feed for a coin that is no longer listed would cost us every other price too.
  const listed = await tradableCoins().catch(() => null);
  const symbols = listed ? coins.filter((c) => listed.has(c)) : [];
  if (symbols.length === 0) return {};
  clearTimeout(book.idle);
  book.idle = setTimeout(stopListening, IDLE_MS);
  book.idle.unref?.();

  const added = symbols.filter((s) => !book.symbols.has(s));
  added.forEach((s) => book.symbols.add(s));
  if (added.length > 0 || !book.stop) listen();

  const missing = () => symbols.some((s) => !book.prices.has(s));
  if (missing()) {
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        book.waiting.delete(check);
        resolve();
      };
      const check = () => {
        if (!missing()) done();
      };
      const timer = setTimeout(done, FIRST_PRICE_MS);
      book.waiting.add(check);
    });
  }
  if (!book.live && Date.now() - book.liveAt > STALE_MS) return {};
  return Object.fromEntries(
    symbols.flatMap((s) => {
      const price = book.prices.get(s);
      return price === undefined ? [] : [[s, price]];
    }),
  );
}
