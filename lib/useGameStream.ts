import { useEffect, useEffectEvent, useState } from "react";
import type { ChatMessage, GameUpdate } from "./game";

const MAX_SHOWN = 100;
const RETRY_MS = 4_000;

interface Handlers {
  onUpdate: (update: GameUpdate) => void;
  /** The game was deleted. */
  onClosed: () => void;
}

/** Follows a game and its chat live while the page is visible. */
export function useGameStream(
  gameId: string,
  role: "player" | "watcher",
  { onUpdate, onClosed }: Handlers,
): { connected: boolean; messages: ChatMessage[] | null } {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const update = useEffectEvent(onUpdate);
  const closed = useEffectEvent(onClosed);

  useEffect(() => {
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearTimeout(retry);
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
      source.onerror = () => {
        setConnected(false);
        // The browser gives up after an error page, which is what it gets while the server restarts.
        if (source?.readyState !== EventSource.CLOSED) return;
        stop();
        retry = setTimeout(start, RETRY_MS);
      };
      source.addEventListener("chat", (event) => {
        setMessages(JSON.parse(event.data as string) as ChatMessage[]);
      });
      source.addEventListener("chat-message", (event) => {
        const message = JSON.parse(event.data as string) as ChatMessage;
        setMessages((current) => [...(current ?? []), message].slice(-MAX_SHOWN));
      });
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

  return { connected, messages };
}
