"use client";

import { useState } from "react";
import { blockPlayer } from "@/app/actions";
import { useAction } from "@/lib/useAction";

/** For site moderators. Asks once more before blocking. */
export default function BlockButton({ nickname }: { nickname: string }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)}>
        Block {nickname}
      </button>
    );
  }
  return (
    <>
      <span>Block {nickname} from the whole site? This also deletes their messages.</span>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => blockPlayer(nickname), () => setAsking(false))}
      >
        Block
      </button>
      <button type="button" className="quiet" onClick={() => setAsking(false)}>
        Cancel
      </button>
      {error && <span className="error" role="alert">{error}</span>}
    </>
  );
}
