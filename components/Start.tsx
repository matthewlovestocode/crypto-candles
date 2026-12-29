"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import {
  createPlayer,
  deleteGame,
  newRecoveryCode,
  signIn,
  signOut,
  startGame,
  type Result,
} from "@/app/actions";
import Portrait from "./Portrait";
import { dollars, signedPercent } from "@/lib/format";
import type { Game } from "@/lib/game";
import { SLOTS, STARTING_CENTS, netWorthCents } from "@/lib/rules";
import { useLivePrices } from "@/lib/useLivePrices";

interface Props {
  nickname: string | null;
  games: Game[];
}

/** Runs a server action, keeping track of whether it is busy and what went wrong. */
function useAction() {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run<T>(action: () => Promise<Result<T>>, onDone?: (value: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        // A successful redirect returns nothing.
        if (!result) return;
        if (result.ok) onDone?.(result.value);
        else setError(result.error);
      } catch (e) {
        // Next.js uses a thrown value to redirect, which must carry on upwards.
        if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
        setError("Something went wrong. Try again.");
      }
    });
  }
  return { busy, error, run };
}

export default function Start({ nickname, games }: Props) {
  // Kept here, above both views, so the code is still on screen after signing in.
  const [code, setCode] = useState<string | null>(null);

  return (
    <main className="start">
      <div className="hero">
        <Portrait className="portrait" />
        <div>
          <h1>Mr. Anderson</h1>
          <p className="intro">
            You are Mr. Anderson. You sleep on a friend’s couch, and you have some money to trade
            with. The money is fictional. The crypto prices are real and live, and they keep moving
            while you’re away.
          </p>
        </div>
      </div>
      {code && <RecoveryCode code={code} onDone={() => setCode(null)} />}
      {nickname ? (
        <Saves nickname={nickname} games={games} onNewCode={setCode} />
      ) : (
        <Entry onCode={setCode} />
      )}
    </main>
  );
}

function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="box stack code-box" aria-labelledby="code-title">
      <h2 id="code-title">Save your recovery code</h2>
      <p className="code">{code}</p>
      <p>
        This is the only way to get back to your games on another device or browser. It won’t be
        shown again.
      </p>
      <div className="row">
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true), () => {})}
        >
          {copied ? "Copied" : "Copy code"}
        </button>
        <button type="button" className="primary" onClick={onDone}>
          I’ve saved it
        </button>
      </div>
    </section>
  );
}

function Entry({ onCode }: { onCode: (code: string) => void }) {
  const create = useAction();
  const enter = useAction();

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nickname = String(new FormData(event.currentTarget).get("nickname"));
    create.run(() => createPlayer(nickname), onCode);
  }
  function onEnter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code"));
    enter.run(() => signIn(code));
  }

  return (
    <div className="entry">
      <form className="box stack" onSubmit={onCreate}>
        <h2>New player</h2>
        <label className="field">
          Nickname
          <input name="nickname" required maxLength={20} autoComplete="off" spellCheck={false} />
        </label>
        {create.error && <p className="error" role="alert">{create.error}</p>}
        <button className="primary" disabled={create.busy}>
          Create player
        </button>
      </form>
      <form className="box stack" onSubmit={onEnter}>
        <h2>Returning player</h2>
        <label className="field">
          Recovery code
          <input name="code" required maxLength={40} autoComplete="off" spellCheck={false} />
        </label>
        {enter.error && <p className="error" role="alert">{enter.error}</p>}
        <button disabled={enter.busy}>Sign in</button>
      </form>
    </div>
  );
}

function Saves({
  nickname,
  games,
  onNewCode,
}: {
  nickname: string;
  games: Game[];
  onNewCode: (code: string) => void;
}) {
  const { prices } = useLivePrices(games.flatMap((g) => g.holdings.map((h) => h.coin)));
  const account = useAction();
  const [leaving, setLeaving] = useState(false);

  return (
    <>
      <div className="slots">
        {SLOTS.map((slot) => {
          const game = games.find((g) => g.slot === slot);
          return game ? (
            <SavedGame key={game.id} game={game} prices={prices} />
          ) : (
            <NewGame key={slot} slot={slot} />
          );
        })}
      </div>
      <div className="row account">
        <span className="muted">Signed in as {nickname}</span>
        {leaving ? (
          <>
            <span>Without your recovery code you can’t get back in.</span>
            <button type="button" onClick={() => void signOut()}>
              Sign out
            </button>
            <button type="button" className="quiet" onClick={() => setLeaving(false)}>
              Stay
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="quiet"
              disabled={account.busy}
              onClick={() => account.run(newRecoveryCode, onNewCode)}
            >
              Replace recovery code
            </button>
            <button type="button" className="quiet" onClick={() => setLeaving(true)}>
              Sign out
            </button>
          </>
        )}
        {account.error && <p className="error" role="alert">{account.error}</p>}
      </div>
    </>
  );
}

function SavedGame({ game, prices }: { game: Game; prices: Record<string, number> }) {
  const { busy, error, run } = useAction();
  const [deleting, setDeleting] = useState(false);
  const worth = netWorthCents(game.cashCents, game.holdings, prices);
  const gain = worth === null ? null : (worth / game.startingCents - 1) * 100;

  return (
    <section className="box stack" aria-label={`Save slot ${game.slot}`}>
      <div>
        <h2>Slot {game.slot}</h2>
        <p className="worth num">{worth === null ? "…" : dollars(worth)}</p>
        <p className="muted">
          {gain === null ? "Loading prices" : signedPercent(gain)}, started with{" "}
          {dollars(game.startingCents).replace(".00", "")}
        </p>
      </div>
      {deleting ? (
        <>
          <p>Delete this game? You can’t undo it.</p>
          <div className="row">
            <button type="button" disabled={busy} onClick={() => run(() => deleteGame(game.id))}>
              Delete game
            </button>
            <button type="button" className="quiet" onClick={() => setDeleting(false)}>
              Keep it
            </button>
          </div>
        </>
      ) : (
        <div className="row">
          <Link className="primary link-button" href={`/play/${game.id}`}>
            Continue
          </Link>
          <button type="button" className="quiet" onClick={() => setDeleting(true)}>
            Delete
          </button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

function NewGame({ slot }: { slot: number }) {
  const { busy, error, run } = useAction();
  const [cents, setCents] = useState<number>(STARTING_CENTS[1]);
  return (
    <section className="box stack" aria-label={`Save slot ${slot}`}>
      <div>
        <h2>Slot {slot}</h2>
        <p className="muted">Empty. Choose your starting money.</p>
      </div>
      <div className="row" role="group" aria-label="Starting money">
        {STARTING_CENTS.map((amount) => (
          <button
            key={amount}
            type="button"
            aria-pressed={amount === cents}
            onClick={() => setCents(amount)}
          >
            {dollars(amount).replace(".00", "")}
          </button>
        ))}
      </div>
      <div>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => run(() => startGame(slot, cents))}
        >
          Start game
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
