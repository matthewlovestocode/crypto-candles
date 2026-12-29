export interface Trade {
  /** Unix seconds (UTC). */
  time: number;
  price: number;
  size: number;
}

interface Feed {
  symbols: string[];
  channel: "matches" | "ticker";
  onMessage: (message: FeedMessage) => void;
  /** True once Coinbase confirms the feed, false whenever it drops. */
  onLive: (live: boolean) => void;
}

const URL = "wss://ws-feed.exchange.coinbase.com";
// Coinbase sends a heartbeat every second, so this much silence means the connection is dead.
const SILENCE_MS = 10_000;
const MAX_RETRY_MS = 30_000;

interface FeedMessage {
  type: string;
  product_id: string;
  time: string;
  price: string;
  size: string;
  best_bid: string;
}

/** Streams every trade for a coin. Returns a function that stops it. */
export function streamTrades(
  symbol: string,
  { onTrade, onLive }: { onTrade: (trade: Trade) => void; onLive: (live: boolean) => void },
): () => void {
  return stream({
    symbols: [symbol],
    channel: "matches",
    onLive,
    onMessage: (message) => {
      if (message.type !== "match" && message.type !== "last_match") return;
      onTrade({
        time: Date.parse(message.time) / 1000,
        price: Number(message.price),
        // The last trade before we joined is already counted in the loaded candles.
        size: message.type === "match" ? Number(message.size) : 0,
      });
    },
  });
}

/** Streams what each coin could be sold for. Returns a function that stops it. */
export function streamPrices(
  symbols: string[],
  { onPrice, onLive }: { onPrice: (symbol: string, price: number) => void; onLive: (live: boolean) => void },
): () => void {
  return stream({
    symbols,
    channel: "ticker",
    onLive,
    onMessage: (message) => {
      if (message.type !== "ticker") return;
      onPrice(message.product_id.replace(/-USD$/, ""), Number(message.best_bid));
    },
  });
}

/** Keeps a connection to Coinbase's public feed, reconnecting when needed. */
function stream({ symbols, channel, onMessage, onLive }: Feed): () => void {
  let socket: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryMs = 1_000;
  let stopped = false;

  function connect() {
    const ws = new WebSocket(URL);
    socket = ws;

    // A dead connection may never report that it closed, so don't wait for its close event.
    const drop = () => {
      if (stopped || socket !== ws) return;
      socket = null;
      ws.close();
      onLive(false);
      clearTimeout(timer);
      timer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    };
    const expectMessage = () => {
      clearTimeout(timer);
      timer = setTimeout(drop, SILENCE_MS);
    };

    expectMessage();
    ws.onopen = () =>
      ws.send(
        JSON.stringify({
          type: "subscribe",
          product_ids: symbols.map((symbol) => `${symbol}-USD`),
          channels: [channel, "heartbeat"],
        }),
      );
    ws.onclose = drop;
    ws.onmessage = (event) => {
      if (stopped || socket !== ws) return;
      expectMessage();
      const message = JSON.parse(event.data as string) as FeedMessage;
      if (message.type === "subscriptions") {
        retryMs = 1_000;
        onLive(true);
      } else if (message.type === "error") {
        drop();
      } else {
        onMessage(message);
      }
    };
  }

  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    socket?.close();
  };
}
