"use client";

import { useCallback, useEffect, useState } from "react";
import CandleChart from "./CandleChart";
import CoinPicker from "./CoinPicker";
import HowToRead from "./HowToRead";
import { REFRESH_MS, getCandles, getCoins } from "@/lib/coinbase";
import { DEFAULT_COIN, INTERVALS, type Candle, type Coin, type Interval } from "@/lib/markets";

const NO_CANDLES: Candle[] = [];

export default function Dashboard() {
  const [coin, setCoin] = useState<Coin>(DEFAULT_COIN);
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [coinsFailed, setCoinsFailed] = useState(false);
  const [interval, setInterval] = useState<Interval>(INTERVALS[3]);
  const [data, setData] = useState<{ key: string; candles: Candle[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  const loadCoins = useCallback(() => {
    setCoinsFailed(false);
    getCoins().then(setCoins, () => setCoinsFailed(true));
  }, []);
  useEffect(loadCoins, [loadCoins]);

  const key = `${coin.symbol}:${interval.id}`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const candles = await getCandles(coin, interval, controller.signal);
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
  const loaded = data?.key === key;
  const candles = loaded ? data.candles : NO_CANDLES;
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
        <CoinPicker
          coins={coins}
          failed={coinsFailed}
          onRetry={loadCoins}
          selected={coin}
          onSelect={setCoin}
        />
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
              {failed
                ? "Couldn’t load prices. Retrying shortly."
                : loaded
                  ? "No recent trades at this candle size. Try a longer one."
                  : "Loading prices…"}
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
