"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import HowToRead from "./HowToRead";
import Market from "./Market";
import OrderForm from "./OrderForm";
import Portfolio from "./Portfolio";
import Portrait from "./Portrait";
import { getCoins } from "@/lib/coinbase";
import type { Game } from "@/lib/game";
import { DEFAULT_COIN, type Coin } from "@/lib/markets";
import { useLivePrices } from "@/lib/useLivePrices";

export default function GameScreen({ initialGame }: { initialGame: Game }) {
  const [game, setGame] = useState(initialGame);
  const [coin, setCoin] = useState<Coin>(DEFAULT_COIN);
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [coinsFailed, setCoinsFailed] = useState(false);

  const loadCoins = useCallback(() => {
    setCoinsFailed(false);
    getCoins().then(setCoins, () => setCoinsFailed(true));
  }, []);
  useEffect(loadCoins, [loadCoins]);

  const bySymbol = useMemo(() => new Map(coins?.map((c) => [c.symbol, c])), [coins]);
  const { prices } = useLivePrices([coin.symbol, ...game.holdings.map((h) => h.coin)]);

  return (
    <main>
      <div className="topbar">
        <div className="brand">
          <Portrait className="portrait" />
          <h1>Mr. Anderson</h1>
        </div>
        <p className="row">
          <span className="muted">Slot {game.slot}, saved after every trade</span>
          <Link href="/">All saves</Link>
        </p>
      </div>
      <div className="game">
        <Market
          coin={coin}
          onSelectCoin={setCoin}
          coins={coins}
          coinsFailed={coinsFailed}
          onRetryCoins={loadCoins}
        />
        <div className="side">
          <OrderForm
            // Start with an empty form for each coin, so an amount is never carried over.
            key={coin.symbol}
            game={game}
            coin={coin}
            price={prices[coin.symbol]}
            onTraded={setGame}
          />
          <Portfolio game={game} prices={prices} coins={bySymbol} onSelectCoin={setCoin} />
        </div>
      </div>
      <HowToRead />
    </main>
  );
}
