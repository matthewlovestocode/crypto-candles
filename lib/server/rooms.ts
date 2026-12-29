import type { ChatMessage } from "../game";
import { DEFAULT_COIN } from "../markets";

export type RoomEvent =
  | { type: "changed" }
  /** The game was deleted or hidden. */
  | { type: "closed" }
  /** The server is about to stop. */
  | { type: "stopping" }
  | { type: "message"; message: ChatMessage }
  /** Messages were removed, so the whole chat has to be read again. */
  | { type: "chat" };

/** Someone with a game open. */
type Listener = (event: RoomEvent) => void;

interface Room {
  players: Set<Listener>;
  watchers: Set<Listener>;
  coin: string;
}

// Kept in memory: it only matters while people are connected to this server. On globalThis because
// Next.js can load this module more than once in the same process.
const shared = globalThis as unknown as { gameRooms?: Map<string, Room>; stopping?: boolean };
const rooms = (shared.gameRooms ??= new Map());

/** Tells everyone in the room about something. */
export function publish(gameId: string, event: RoomEvent = { type: "changed" }) {
  const room = rooms.get(gameId);
  if (room) [...room.players, ...room.watchers].forEach((listener) => listener(event));
}

/** Joins a game's room. Returns a function that leaves it. */
export function join(gameId: string, role: "player" | "watcher", listener: Listener): () => void {
  let room = rooms.get(gameId);
  if (!room) {
    room = { players: new Set(), watchers: new Set(), coin: DEFAULT_COIN.symbol };
    rooms.set(gameId, room);
  }
  const group = role === "player" ? room.players : room.watchers;
  group.add(listener);
  publish(gameId);
  return () => {
    if (!group.delete(listener)) return;
    if (room.players.size + room.watchers.size === 0) rooms.delete(gameId);
    else publish(gameId);
  };
}

export function roomState(gameId: string): { coin: string; playing: boolean; watching: number } {
  const room = rooms.get(gameId);
  return {
    coin: room?.coin ?? DEFAULT_COIN.symbol,
    playing: Boolean(room?.players.size),
    watching: room?.watchers.size ?? 0,
  };
}

export function closeRoom(gameId: string) {
  const room = rooms.get(gameId);
  rooms.delete(gameId);
  if (room) [...room.players, ...room.watchers].forEach((listener) => listener({ type: "closed" }));
}

export function setCoin(gameId: string, coin: string) {
  const room = rooms.get(gameId);
  if (!room || room.coin === coin) return;
  room.coin = coin;
  publish(gameId);
}

export function playingGames(): Set<string> {
  return new Set([...rooms].filter(([, room]) => room.players.size > 0).map(([id]) => id));
}

/** Ends every stream so the server can stop. Browsers reconnect to the next one. */
export function closeAllRooms() {
  shared.stopping = true;
  const open = [...rooms.values()];
  rooms.clear();
  for (const room of open) {
    [...room.players, ...room.watchers].forEach((listener) => listener({ type: "stopping" }));
  }
}

export const isStopping = () => Boolean(shared.stopping);
