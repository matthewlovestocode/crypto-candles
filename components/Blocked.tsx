"use client";

import { useState } from "react";
import { unblockPlayer } from "@/app/actions";
import { useAction } from "@/lib/useAction";

/** For site moderators: everyone who is blocked. */
export default function Blocked({ initial }: { initial: string[] }) {
  const [blocked, setBlocked] = useState(initial);
  const { busy, error, run } = useAction();
  return (
    <section className="stack blocked" aria-labelledby="blocked-title">
      <h2 id="blocked-title">Blocked players</h2>
      {blocked.length === 0 && <p className="muted">Nobody is blocked.</p>}
      <div className="row">
        {blocked.map((nickname) => (
          <button
            key={nickname}
            type="button"
            disabled={busy}
            onClick={() => run(() => unblockPlayer(nickname), setBlocked)}
          >
            Unblock {nickname}
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
