import { useEffect, useState } from "react";
import { applyTrades, mergeLoaded } from "./candles";
import { REFRESH_MS, getCandles } from "./coinbase";
import { streamTrades, type Trade } from "./live";
import type { Candle, Coin, Interval } from "./markets";

/** While the live feed works, full reloads only correct small drifts such as volume. */
const LIVE_REFRESH_MS = 60_000;
/** Busy coins trade many times a second, so trades are drawn in small batches. */
const DRAW_MS = 100;

const NO_CANDLES: Candle[] = [];

export function useCandles(coin: Coin, interval: Interval) {
  const key = `${coin.symbol}:${interval.id}`;
  const [data, setData] = useState<{ key: string; candles: Candle[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [liveKey, setLiveKey] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let candles: Candle[] | null = null;
    let pending: Trade[] = [];
    let live = false;
    let loadedAt = 0;
    let drawTimer: number | undefined;
    let stopStream: (() => void) | null = null;

    function draw() {
      drawTimer = undefined;
      // Trades that arrive before the history wait for it.
      if (!candles || pending.length === 0) return;
      candles = applyTrades(candles, pending, interval.seconds);
      pending = [];
      setData({ key, candles });
    }

    async function load() {
      try {
        const loaded = await getCandles(coin, interval, controller.signal);
        candles = live && candles ? mergeLoaded(loaded, candles) : loaded;
        loadedAt = Date.now();
        setData({ key, candles });
        setFailedKey(null);
        draw();
      } catch {
        if (!controller.signal.aborted) setFailedKey(key);
      }
    }

    function setLive(value: boolean) {
      live = value;
      setLiveKey(value ? key : null);
    }

    function startStream() {
      stopStream ??= streamTrades(coin.symbol, {
        onLive: setLive,
        onTrade: (trade) => {
          pending.push(trade);
          drawTimer ??= window.setTimeout(draw, DRAW_MS);
        },
      });
    }

    function onVisibility() {
      if (document.hidden) {
        stopStream?.();
        stopStream = null;
        setLive(false);
      } else {
        void load();
        startStream();
      }
    }

    void load();
    if (!document.hidden) startStream();
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (live && Date.now() - loadedAt < LIVE_REFRESH_MS) return;
      void load();
    }, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      controller.abort();
      stopStream?.();
      window.clearTimeout(drawTimer);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [coin, interval, key]);

  // Never show the previous coin's candles under the new coin's name.
  const loaded = data?.key === key;
  return {
    key,
    candles: loaded ? data.candles : NO_CANDLES,
    loaded,
    failed: failedKey === key,
    live: liveKey === key,
  };
}
