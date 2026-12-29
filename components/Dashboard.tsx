"use client";

import { useCallback, useEffect, useState } from "react";
import CandleChart from "./CandleChart";
import CoinPicker from "./CoinPicker";
import HowToRead from "./HowToRead";
import { getCoins } from "@/lib/coinbase";
import { DEFAULT_COIN, INTERVALS, type Coin, type Interval } from "@/lib/markets";
import { useCandles } from "@/lib/useCandles";

export default function Dashboard() {
  const [coin, setCoin] = useState<Coin>(DEFAULT_COIN);
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [coinsFailed, setCoinsFailed] = useState(false);
  const [interval, setInterval] = useState<Interval>(INTERVALS[3]);
  const [hoverTime, setHoverTime] = useState<number | null>(null);

  const loadCoins = useCallback(() => {
    setCoinsFailed(false);
    getCoins().then(setCoins, () => setCoinsFailed(true));
  }, []);
  useEffect(loadCoins, [loadCoins]);

  const { key, candles, loaded, failed, live } = useCandles(coin, interval);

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
        {live
          ? "Live prices from Coinbase. Times are in UTC."
          : failed && candles.length > 0
            ? "Couldn’t refresh, so these prices may be out of date. Retrying shortly."
            : "Connecting to live prices. Until then, prices refresh every 15 seconds. Times are in UTC."}
      </p>

      <HowToRead />
    </main>
  );
}
