"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Chat from "./Chat";
import HowToRead from "./HowToRead";
import Life from "./Life";
import Market from "./Market";
import OrderForm from "./OrderForm";
import Portfolio from "./Portfolio";
import Portrait from "./Portrait";
import { showCoin, updateLevel } from "@/app/actions";
import type { Game } from "@/lib/game";
import { HOMES, THINGS, currentHome, levelFor, totalCents } from "@/lib/life";
import { DEFAULT_COIN, type Coin } from "@/lib/markets";
import { netWorthCents } from "@/lib/rules";
import { useCoins } from "@/lib/useCoins";
import { useGameStream } from "@/lib/useGameStream";
import { useLivePrices } from "@/lib/useLivePrices";

/** How long to wait before asking again when the server disagrees about a new level. */
const LEVEL_RETRY_MS = 15_000;

interface Props {
  initialGame: Game;
  nickname: string;
  /** Nicknames the player has muted. */
  muted: string[];
  /** Moderates the whole site. */
  isModerator: boolean;
}

export default function GameScreen({ initialGame, nickname, muted, isModerator }: Props) {
  const [game, setGame] = useState(initialGame);
  const [coin, setCoin] = useState<Coin>(DEFAULT_COIN);
  const [watching, setWatching] = useState(0);
  const { coins, failed, retry, bySymbol } = useCoins();
  const { prices } = useLivePrices([coin.symbol, ...game.holdings.map((h) => h.coin)]);
  const worth = netWorthCents(game.cashCents, game.holdings, prices);

  const router = useRouter();
  const { connected, messages } = useGameStream(game.id, "player", {
    onUpdate: (update) => {
      setGame(update.game);
      setWatching(update.watching);
    },
    onClosed: () => router.push("/"),
  });
  // Let people watching see the same coin. Sent again after reconnecting, in case it was missed.
  useEffect(() => {
    if (connected) showCoin(game.id, coin.symbol).catch(() => {});
  }, [connected, game.id, coin.symbol]);

  // The server decides the level. This only asks it to look when a new one seems to be reached.
  const [newLevel, setNewLevel] = useState<number | null>(null);
  const askedAt = useRef(0);
  const earned = worth === null ? 1 : levelFor(totalCents(game, worth), game.startingCents);
  useEffect(() => {
    if (earned <= game.level || Date.now() - askedAt.current < LEVEL_RETRY_MS) return;
    askedAt.current = Date.now();
    updateLevel(game.id).then(
      (result) => {
        if (!result.ok || result.value.level <= game.level) return;
        // Only the level: a trade may have finished in the meantime.
        const { level } = result.value;
        setGame((current) => ({ ...current, level }));
        setNewLevel(level);
        askedAt.current = 0;
      },
      () => {}, // Asked again on a later price change.
    );
  }, [earned, game.id, game.level, worth]);

  const unlocked = [...HOMES, ...THINGS].filter((item) => item.level === newLevel);

  return (
    <main>
      <div className="topbar">
        <div className="brand">
          <Portrait className="portrait" />
          <h1>Mr. Anderson</h1>
        </div>
        <p className="row">
          {watching > 0 && <span className="muted">{watching} watching</span>}
          <a href="#life">
            Level {game.level}, {currentHome(game).name}
          </a>
          <Link href="/">All saves</Link>
        </p>
      </div>
      <div role="status">
        {newLevel !== null && (
          <div className="box level-up">
            <p>
              <strong>Level {newLevel}.</strong> You can now buy:{" "}
              {unlocked.map((item) => item.name.toLowerCase()).join(", ")}.
            </p>
            <button type="button" onClick={() => setNewLevel(null)}>
              Close
            </button>
          </div>
        )}
      </div>
      <div className="game">
        <Market
          coin={coin}
          onSelectCoin={setCoin}
          coins={coins}
          coinsFailed={failed}
          onRetryCoins={retry}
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
          <Portfolio game={game} worth={worth} prices={prices} coins={bySymbol} onSelectCoin={setCoin} />
        </div>
        <Chat gameId={game.id} messages={messages} you={nickname} muted={muted} isModerator={isModerator} />
        <Life game={game} worth={worth} onChange={setGame} />
      </div>
      <HowToRead />
    </main>
  );
}
