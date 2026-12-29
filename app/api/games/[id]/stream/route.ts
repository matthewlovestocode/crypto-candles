import type { NextRequest } from "next/server";
import type { GameUpdate } from "@/lib/game";
import { listMessages } from "@/lib/server/chat";
import { findPublicGame } from "@/lib/server/games";
import { currentPlayer } from "@/lib/server/players";
import { isStopping, join, roomState } from "@/lib/server/rooms";

/** Regular traffic keeps proxies from closing a quiet connection. */
const HEARTBEAT_MS = 20_000;

/** Sends a game's state and chat now and after every change, as server-sent events. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/games/[id]/stream">) {
  if (isStopping()) {
    // Without "close", a browser trying again would keep the old server running.
    return new Response("Restarting", { status: 503, headers: { Connection: "close" } });
  }
  const { id } = await params;
  const found = findPublicGame(id);
  if (!found) return new Response("Not found", { status: 404 });

  const asPlayer = request.nextUrl.searchParams.get("role") === "player";
  const isPlayer = asPlayer && (await currentPlayer())?.id === found.playerId;

  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      const heartbeat = setInterval(() => send(": still here\n\n"), HEARTBEAT_MS);
      let leave = () => {};
      stop = () => {
        clearInterval(heartbeat);
        leave();
      };
      const end = () => {
        stop();
        try {
          controller.close();
        } catch {
          // The visitor has already gone.
        }
      };
      const sendAs = (name: string, data: unknown) =>
        send(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
      sendAs("chat", listMessages(id));
      leave = join(id, isPlayer ? "player" : "watcher", (event) => {
        if (event.type === "stopping") return end();
        if (event.type === "message") return sendAs("chat-message", event.message);
        if (event.type === "chat") return sendAs("chat", listMessages(id));
        const current = event.type === "closed" ? null : findPublicGame(id);
        if (!current) {
          sendAs("closed", {});
          end();
          return;
        }
        const update: GameUpdate = {
          game: current.game,
          nickname: current.nickname,
          ...roomState(id),
        };
        send(`data: ${JSON.stringify(update)}\n\n`);
      });
      if (request.signal.aborted) end();
      else request.signal.addEventListener("abort", end);
    },
    cancel: () => stop(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      // Asks proxies to pass each event on at once.
      "X-Accel-Buffering": "no",
    },
  });
}
