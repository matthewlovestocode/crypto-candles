import { useEffect, useEffectEvent, useState } from "react";
import type { GameUpdate } from "./game";

interface Handlers {
  onUpdate: (update: GameUpdate) => void;
  /** The game was deleted. */
  onClosed: () => void;
}

/** Follows a game live while the page is visible. Returns whether it is connected. */
export function useGameStream(
  gameId: string,
  role: "player" | "watcher",
  { onUpdate, onClosed }: Handlers,
): boolean {
  const [connected, setConnected] = useState(false);
  const update = useEffectEvent(onUpdate);
  const closed = useEffectEvent(onClosed);

  useEffect(() => {
    let source: EventSource | null = null;
    const stop = () => {
      source?.close();
      source = null;
      setConnected(false);
    };
    const start = () => {
      if (source) return;
      // Reconnects by itself, and gets the current state each time it does.
      source = new EventSource(`/api/games/${gameId}/stream?role=${role}`);
      source.onmessage = (event) => {
        setConnected(true);
        update(JSON.parse(event.data as string) as GameUpdate);
      };
      source.onerror = () => setConnected(false);
      source.addEventListener("closed", () => {
        stop();
        closed();
      });
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [gameId, role]);

  return connected;
}
