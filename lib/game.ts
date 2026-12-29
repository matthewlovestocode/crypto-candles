import type { Holding, Side } from "./rules";

export interface GameTrade {
  id: number;
  side: Side;
  coin: string;
  quantity: number;
  price: number;
  cents: number;
  profitCents: number | null;
  createdAt: number;
}

export interface Game {
  id: string;
  slot: number;
  startingCents: number;
  cashCents: number;
  createdAt: number;
  /** Spending money: cashed out and not spent yet. */
  walletCents: number;
  /** Everything ever cashed out, including what has been spent. */
  cashedOutCents: number;
  /** The highest level reached. */
  level: number;
  /** Ids of the homes and things bought. */
  owned: string[];
  holdings: Holding[];
  /** Newest first. */
  trades: GameTrade[];
}

/** One game's place in the lobby. */
export interface Standing {
  id: string;
  nickname: string;
  level: number;
  home: string;
  startingCents: number;
  /** Null while a price is missing. */
  gainPercent: number | null;
}

/** What everyone with a game open receives whenever something changes. */
export interface GameUpdate {
  game: Game;
  nickname: string;
  /** The coin the player is looking at. */
  coin: string;
  /** Whether the player has the game open now. */
  playing: boolean;
  watching: number;
}

export interface ChatMessage {
  id: number;
  nickname: string;
  text: string;
  createdAt: number;
  /** Written by the person playing the game. */
  fromPlayer: boolean;
}
