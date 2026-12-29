"use client";

import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Candle } from "@/lib/markets";

const UP = "#2fbf8f";
const DOWN = "#f0616d";

interface Props {
  candles: Candle[];
  decimals: number;
  /** Changes when the coin or interval changes, which resets the zoom. */
  viewKey: string;
  /** Called with the candle under the cursor, or null when there is none. */
  onHover: (time: number | null) => void;
}

export default function CandleChart({ candles, decimals, viewKey, onHover }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const prices = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumes = useRef<ISeriesApi<"Histogram"> | null>(null);
  const fittedKey = useRef<string | null>(null);
  const drawn = useRef<Candle[]>([]);

  useEffect(() => {
    const api = createChart(container.current!, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0e1411" },
        textColor: "#93a69a",
      },
      grid: { vertLines: { color: "#18211c" }, horzLines: { color: "#18211c" } },
      rightPriceScale: { borderColor: "#26322b" },
      timeScale: { borderColor: "#26322b", timeVisible: true, secondsVisible: false },
    });
    chart.current = api;
    prices.current = api.addSeries(CandlestickSeries, {
      upColor: UP,
      downColor: DOWN,
      wickUpColor: UP,
      wickDownColor: DOWN,
      borderVisible: false,
    });
    prices.current.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.25 } });
    volumes.current = api.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volumes.current.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    return () => {
      api.remove();
      chart.current = null;
      fittedKey.current = null;
      drawn.current = [];
    };
  }, []);

  useEffect(() => {
    const api = chart.current;
    if (!api) return;
    const handler = (param: MouseEventParams) =>
      onHover((param.time as number | undefined) ?? null);
    api.subscribeCrosshairMove(handler);
    return () => api.unsubscribeCrosshairMove(handler);
  }, [onHover]);

  useEffect(() => {
    prices.current?.applyOptions({
      priceFormat: { type: "price", precision: decimals, minMove: 10 ** -decimals },
    });
  }, [decimals]);

  useEffect(() => {
    const priceBar = (c: Candle) => ({ ...c, time: c.time as UTCTimestamp });
    const volumeBar = (c: Candle) => ({
      time: c.time as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? `${UP}55` : `${DOWN}55`,
    });
    // Live trades only touch the newest candles and leave the older objects as they were, so
    // those few can be redrawn alone instead of the whole chart.
    const settled = drawn.current.length - 1;
    if (settled > 0 && candles[settled - 1] === drawn.current[settled - 1]) {
      for (const candle of candles.slice(settled)) {
        prices.current?.update(priceBar(candle));
        volumes.current?.update(volumeBar(candle));
      }
    } else {
      prices.current?.setData(candles.map(priceBar));
      volumes.current?.setData(candles.map(volumeBar));
    }
    drawn.current = candles;
    // Live refreshes keep the user's zoom; only a new coin or interval resets it.
    if (candles.length > 0 && fittedKey.current !== viewKey) {
      const wanted = Math.floor((container.current?.clientWidth ?? 900) / 9);
      chart.current?.timeScale().setVisibleLogicalRange({
        from: Math.max(0, candles.length - wanted),
        to: candles.length + 3,
      });
      fittedKey.current = viewKey;
    }
  }, [candles, viewKey]);

  return <div ref={container} className="chart" />;
}
