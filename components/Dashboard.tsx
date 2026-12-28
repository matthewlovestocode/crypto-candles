"use client";

import { useEffect, useState } from "react";
import CandleChart from "./CandleChart";
import HowToRead from "./HowToRead";
import { COINS, INTERVALS, type Candle, type Coin, type Interval } from "@/lib/markets";

const REFRESH_MS = 15_000;
const NO_CANDLES: Candle[] = [];

export default function Dashboard() {
  const [coin, setCoin] = useState<Coin>(COINS[0]);
  const [interval, setInterval] = useState<Interval>(INTERVALS[3]);
  const [data, setData] = useState<{ key: string; candles: Candle[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  const key = `${coin.symbol}:${interval.id}`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch(`/api/candles?coin=${coin.symbol}&interval=${interval.id}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Request failed with ${res.status}`);
        const { candles } = (await res.json()) as { candles: Candle[] };
        setData({ key, candles });
        setFailedKey(null);
      } catch {
        if (!controller.signal.aborted) setFailedKey(key);
      }
    }

    const refresh = () => {
      if (!document.hidden) void load();
    };
    void load();
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [coin, interval, key]);

  // Never show the previous coin's candles under the new coin's name.
  const candles = data?.key === key ? data.candles : NO_CANDLES;
  const failed = failedKey === key;
  const last = candles.at(-1);
  const shown = candles.find((c) => c.time === hoverTime) ?? last;

  const price = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: coin.decimals,
      maximumFractionDigits: coin.decimals,
    });
  const change = shown ? ((shown.close - shown.open) / shown.open) * 100 : 0;

  return (
    <main>
      <header>
        <div>
          <h1>
            {coin.name} <span className="muted">{coin.symbol}/USD</span>
          </h1>
          <p className="price">{last ? `$${price(last.close)}` : "–"}</p>
        </div>
        <label>
          <span className="muted">Coin</span>
          <select
            value={coin.symbol}
            onChange={(e) => setCoin(COINS.find((c) => c.symbol === e.target.value)!)}
          >
            {COINS.map((c) => (
              <option key={c.symbol} value={c.symbol}>
                {c.name} ({c.symbol})
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="intervals" role="group" aria-label="Time per candle">
        {INTERVALS.map((i) => (
          <button
            key={i.id}
            type="button"
            title={`${i.label} per candle`}
            aria-pressed={i.id === interval.id}
            onClick={() => setInterval(i)}
          >
            {i.id}
          </button>
        ))}
      </div>

      <section className="panel" aria-label={`${coin.name} candlestick chart`}>
        <dl className="ohlc">
          {(["open", "high", "low", "close"] as const).map((field) => (
            <div key={field}>
              <dt>{field}</dt>
              <dd>{shown ? price(shown[field]) : "–"}</dd>
            </div>
          ))}
          <div>
            <dt>change</dt>
            <dd className={change >= 0 ? "up" : "down"}>
              {shown ? `${change >= 0 ? "+" : ""}${change.toFixed(2)}%` : "–"}
            </dd>
          </div>
        </dl>
        <div className="chart-wrap">
          <CandleChart
            candles={candles}
            decimals={coin.decimals}
            viewKey={key}
            onHover={setHoverTime}
          />
          {candles.length === 0 && (
            <p className="overlay" role="status">
              {failed ? "Couldn’t load prices. Retrying shortly." : "Loading prices…"}
            </p>
          )}
        </div>
      </section>

      <p className="muted note" role="status">
        {failed && candles.length > 0
          ? "Couldn’t refresh, so these prices may be out of date. Retrying shortly."
          : "Prices from Coinbase, refreshed every 15 seconds. Times are in UTC."}
      </p>

      <HowToRead />
    </main>
  );
}
