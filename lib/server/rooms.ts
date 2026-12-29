import { DEFAULT_COIN } from "../markets";

/** Someone with a game open. Called when the game changes, or with "closed" when it is deleted. */
type Listener = (event: "changed" | "closed") => void;

interface Room {
  players: Set<Listener>;
  watchers: Set<Listener>;
  coin: string;
}

// Kept in memory: it only matters while people are connected to this server. On globalThis because
// Next.js can load this module more than once in the same process.
const shared = globalThis as unknown as { gameRooms?: Map<string, Room> };
const rooms = (shared.gameRooms ??= new Map());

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

/** Tells everyone in the room that something changed. */
export function publish(gameId: string) {
  const room = rooms.get(gameId);
  if (room) [...room.players, ...room.watchers].forEach((listener) => listener("changed"));
}

export function closeRoom(gameId: string) {
  const room = rooms.get(gameId);
  rooms.delete(gameId);
  if (room) [...room.players, ...room.watchers].forEach((listener) => listener("closed"));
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
