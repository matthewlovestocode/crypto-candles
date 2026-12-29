export interface Trade {
  /** Unix seconds (UTC). */
  time: number;
  price: number;
  size: number;
}

interface Handlers {
  onTrade: (trade: Trade) => void;
  /** True once Coinbase confirms the feed, false whenever it drops. */
  onLive: (live: boolean) => void;
}

const URL = "wss://ws-feed.exchange.coinbase.com";
// Coinbase sends a heartbeat every second, so this much silence means the connection is dead.
const SILENCE_MS = 10_000;
const MAX_RETRY_MS = 30_000;

/** Streams every trade for a coin, reconnecting when needed. Returns a function that stops it. */
export function streamTrades(symbol: string, { onTrade, onLive }: Handlers): () => void {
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
          product_ids: [`${symbol}-USD`],
          channels: ["matches", "heartbeat"],
        }),
      );
    ws.onclose = drop;
    ws.onmessage = (event) => {
      if (stopped || socket !== ws) return;
      expectMessage();
      const message = JSON.parse(event.data as string);
      if (message.type === "subscriptions") {
        retryMs = 1_000;
        onLive(true);
      } else if (message.type === "match" || message.type === "last_match") {
        onTrade({
          time: Date.parse(message.time) / 1000,
          price: Number(message.price),
          // The last trade before we joined is already counted in the loaded candles.
          size: message.type === "match" ? Number(message.size) : 0,
        });
      } else if (message.type === "error") {
        drop();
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
