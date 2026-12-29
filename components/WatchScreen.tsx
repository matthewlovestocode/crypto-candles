"use client";

import Link from "next/link";
import { useState } from "react";
import Chat from "./Chat";
import HowToRead from "./HowToRead";
import Life from "./Life";
import Market from "./Market";
import Portfolio from "./Portfolio";
import Portrait from "./Portrait";
import type { GameUpdate } from "@/lib/game";
import { DEFAULT_COIN, type Coin } from "@/lib/markets";
import { netWorthCents } from "@/lib/rules";
import { useCoins } from "@/lib/useCoins";
import { useGameStream } from "@/lib/useGameStream";
import { useLivePrices } from "@/lib/useLivePrices";

/** Someone else's game, live, without any controls that change it. */
export default function WatchScreen({ initial, you }: { initial: GameUpdate; you: string | null }) {
  const [update, setUpdate] = useState(initial);
  const [ended, setEnded] = useState(false);
  // Null follows whatever the player is looking at.
  const [picked, setPicked] = useState<Coin | null>(null);
  const { coins, failed, retry, bySymbol } = useCoins();
  const { connected, messages } = useGameStream(initial.game.id, "watcher", {
    onUpdate: setUpdate,
    onClosed: () => setEnded(true),
  });

  const { game, nickname, playing, watching } = update;
  const { prices } = useLivePrices(game.holdings.map((h) => h.coin));
  const worth = netWorthCents(game.cashCents, game.holdings, prices);
  const coin = picked ?? bySymbol.get(update.coin) ?? DEFAULT_COIN;

  return (
    <main>
      <div className="topbar">
        <div className="brand">
          <Portrait className="portrait" />
          <div>
            <h1>{nickname}</h1>
            <p className="muted" role="status">
              {ended
                ? "This game was deleted"
                : !connected
                  ? "Connecting…"
                  : `${playing ? "Playing as Mr. Anderson now" : "Not playing right now"}, ${watching} watching`}
            </p>
          </div>
        </div>
        <Link href="/">All games</Link>
      </div>
      <div className="game">
        <div className="market">
          {picked && (
            <p className="row follow">
              You’re looking at {picked.name}.
              <button type="button" onClick={() => setPicked(null)}>
                Follow {nickname}
              </button>
            </p>
          )}
          <Market
            coin={coin}
            onSelectCoin={setPicked}
            coins={coins}
            coinsFailed={failed}
            onRetryCoins={retry}
          />
        </div>
        <div className="side">
          <Portfolio game={game} worth={worth} prices={prices} coins={bySymbol} onSelectCoin={setPicked} />
        </div>
        <Chat gameId={game.id} messages={messages} you={you} />
        <Life game={game} worth={worth} />
      </div>
      <HowToRead />
    </main>
  );
}
