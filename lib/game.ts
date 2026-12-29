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
  holdings: Holding[];
  /** Newest first. */
  trades: GameTrade[];
}
