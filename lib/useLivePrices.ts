import { useEffect, useState } from "react";
import { streamPrices } from "./live";

const DRAW_MS = 250;

/** What each coin could be sold for right now. A coin is missing until its first price arrives. */
export function useLivePrices(symbols: string[]): { prices: Record<string, number>; live: boolean } {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [live, setLive] = useState(false);
  const key = [...new Set(symbols)].sort().join(",");

  useEffect(() => {
    if (!key) return;
    let pending: Record<string, number> = {};
    let drawTimer: number | undefined;
    let stop: (() => void) | null = null;

    const start = () => {
      stop ??= streamPrices(key.split(","), {
        onLive: setLive,
        onPrice: (symbol, price) => {
          pending[symbol] = price;
          drawTimer ??= window.setTimeout(() => {
            const batch = pending;
            pending = {};
            drawTimer = undefined;
            setPrices((current) => ({ ...current, ...batch }));
          }, DRAW_MS);
        },
      });
    };
    const onVisibility = () => {
      if (document.hidden) {
        stop?.();
        stop = null;
      } else start();
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop?.();
      window.clearTimeout(drawTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [key]);

  return { prices, live };
}
