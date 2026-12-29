"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signedPercent, wholeDollars } from "@/lib/format";
import type { Standing } from "@/lib/game";

const REFRESH_MS = 10_000;

/** Games being played now, and the leaderboard. `you` is the visitor's nickname. */
export default function Lobby({ you }: { you: string | null }) {
  const [data, setData] = useState<{ leaders: Standing[]; playing: Standing[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/lobby", { signal: controller.signal });
        if (!res.ok) throw new Error(`Request failed with ${res.status}`);
        setData(await res.json());
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    const timer = window.setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  const waiting = failed ? "Couldn’t load this. Trying again shortly." : "Loading…";

  return (
    <div className="lobby">
      <section aria-labelledby="playing-title">
        <h2 id="playing-title">Playing now</h2>
        {!data ? (
          <p className="muted">{waiting}</p>
        ) : data.playing.length === 0 ? (
          <p className="muted">Nobody is playing right now. You can still watch any game below.</p>
        ) : (
          <ul className="list">
            {data.playing.map((game) => (
              <li key={game.id}>
                <div>
                  <Link className="player" href={`/watch/${game.id}`}>
                    {game.nickname}
                  </Link>
                  <p className="muted">
                    Level {game.level}, {game.home}
                  </p>
                </div>
                <Gain value={game.gainPercent} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="leaders-title">
        <h2 id="leaders-title">Leaderboard</h2>
        {!data ? (
          <p className="muted">{waiting}</p>
        ) : data.leaders.length === 0 ? (
          <p className="muted">No games yet. A game joins the leaderboard with its first trade.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Player</th>
                <th scope="col">Home</th>
                <th scope="col" className="wide">
                  Started with
                </th>
                <th scope="col">Gain</th>
              </tr>
            </thead>
            <tbody>
              {data.leaders.map((game, index) => (
                <tr key={game.id}>
                  <td>{index + 1}</td>
                  <td>
                    <Link className="player" href={`/watch/${game.id}`}>
                      {game.nickname}
                    </Link>
                    {game.nickname === you && <span className="muted"> (you)</span>}
                  </td>
                  <td>{game.home}</td>
                  <td className="wide">{wholeDollars(game.startingCents)}</td>
                  <td>
                    <Gain value={game.gainPercent} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Gain({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">…</span>;
  return (
    <span className={`num ${value >= 0.005 ? "up" : value <= -0.005 ? "down" : "muted"}`}>
      {signedPercent(value)}
    </span>
  );
}
