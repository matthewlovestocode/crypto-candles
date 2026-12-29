"use client";

import { useState, type FormEvent } from "react";
import HomeScene from "./HomeScene";
import ThingIcon from "./ThingIcon";
import { buyItem, cashOut } from "@/app/actions";
import { dollars, parseCents, wholeDollars } from "@/lib/format";
import type { Game } from "@/lib/game";
import {
  MAX_LEVEL,
  THINGS,
  currentHome,
  levelCents,
  nextHome,
  priceCents,
  totalCents,
  type Item,
} from "@/lib/life";
import { useAction } from "@/lib/useAction";

interface Props {
  game: Game;
  /** What the portfolio is worth, or null while prices load. */
  worth: number | null;
  /** Left out for people watching, who can look but not buy. */
  onChange?: (game: Game) => void;
}

export default function Life({ game, worth, onChange }: Props) {
  const { busy, error, run } = useAction();
  const home = currentHome(game);
  const next = nextHome(game);

  const offer = (item: Item) => {
    const price = priceCents(item, game.startingCents);
    if (game.level < item.level) return <span className="muted">Level {item.level}</span>;
    if (!onChange) return <span className="muted">{wholeDollars(price)}</span>;
    return (
      <button
        type="button"
        disabled={busy || price > game.walletCents}
        aria-label={`Buy ${item.name} for ${wholeDollars(price)}`}
        onClick={() => run(() => buyItem(game.id, item.id), onChange)}
      >
        Buy for {wholeDollars(price)}
      </button>
    );
  };

  return (
    <section className="life" id="life" aria-label="Life">
      <div className="box home">
        <HomeScene home={home.id} />
        <div className="home-text">
          <div>
            <p className="muted">Home</p>
            <h2>{home.name}</h2>
          </div>
          {next ? (
            <div className="row">
              <span>Next: {next.name}</span>
              {offer(next)}
            </div>
          ) : (
            <p>The top of the ladder.</p>
          )}
        </div>
      </div>

      <div className="life-columns">
        <div className="box stack">
          <LevelProgress game={game} worth={worth} />
          <div className="spending">
            <h3>Spending money</h3>
            <p className="worth num">{dollars(game.walletCents)}</p>
          </div>
          {onChange && <CashOut game={game} onChange={onChange} />}
        </div>
        <div className="box">
          <h2>Things</h2>
          <ul className="list things">
            {THINGS.map((thing) => {
              const owned = game.owned.includes(thing.id);
              return (
                <li key={thing.id} className={owned ? "owned" : undefined}>
                  <span className="row">
                    <ThingIcon thing={thing.id} />
                    {thing.name}
                  </span>
                  {owned ? <span className="up">Owned</span> : offer(thing)}
                </li>
              );
            })}
          </ul>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </section>
  );
}

function LevelProgress({ game, worth }: { game: Game; worth: number | null }) {
  const total = worth === null ? null : totalCents(game, worth);
  if (game.level === MAX_LEVEL) {
    return (
      <div>
        <h2>Level {game.level}</h2>
        <p className="muted">The highest level. Everything is unlocked.</p>
      </div>
    );
  }
  const from = levelCents(game.level, game.startingCents);
  const to = levelCents(game.level + 1, game.startingCents);
  const done = total === null ? 0 : Math.min(1, Math.max(0, (total - from) / (to - from)));
  return (
    <div>
      <h2>Level {game.level}</h2>
      <progress value={done} aria-label={`Progress to level ${game.level + 1}`} />
      <p className="muted num">
        {total === null ? "…" : dollars(total)} of {wholeDollars(to)} for level {game.level + 1}.
        Cashed-out money counts, even once it’s spent.
      </p>
    </div>
  );
}

function CashOut({ game, onChange }: { game: Game; onChange: (game: Game) => void }) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const cents = parseCents(text);
    setProblem(cents === null ? "Enter an amount in dollars, such as 250." : null);
    if (cents === null || busy) return;
    run(
      () => cashOut(game.id, cents),
      (changed) => {
        onChange(changed);
        setText("");
      },
    );
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <label className="field">
        Cash out from trading, in dollars
        <span className="input-row">
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button className="primary" disabled={busy || game.cashCents === 0}>
            Cash out
          </button>
        </span>
      </label>
      <p className="muted">
        {game.cashCents === 0
          ? "You have no trading cash. Sell some coins to cash out."
          : `${dollars(game.cashCents)} available. It pays for homes and things, and can’t go back into trading.`}
      </p>
      {(problem ?? error) && <p className="error" role="alert">{problem ?? error}</p>}
    </form>
  );
}
