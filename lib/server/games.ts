import { randomUUID } from "node:crypto";
import { getCoins, getQuote } from "../coinbase";
import type { Game, GameTrade } from "../game";
import { buy, sell, RuleError, SLOTS, STARTING_CENTS, type Holding, type Side } from "../rules";
import { db, transaction } from "./db";

const RECENT_TRADES = 20;
const COINS_CACHE_MS = 10 * 60_000;

type Row = Record<string, unknown>;

function toGame(row: Row): Game {
  const id = String(row.id);
  const holdings = db()
    .prepare("SELECT coin, quantity, cost_cents FROM holdings WHERE game_id = ? ORDER BY coin")
    .all(id)
    .map(
      (h): Holding => ({
        coin: String(h.coin),
        quantity: Number(h.quantity),
        costCents: Number(h.cost_cents),
      }),
    );
  const trades = db()
    .prepare("SELECT * FROM trades WHERE game_id = ? ORDER BY id DESC LIMIT ?")
    .all(id, RECENT_TRADES)
    .map(
      (t): GameTrade => ({
        id: Number(t.id),
        side: t.side as Side,
        coin: String(t.coin),
        quantity: Number(t.quantity),
        price: Number(t.price),
        cents: Number(t.cents),
        profitCents: t.profit_cents === null ? null : Number(t.profit_cents),
        createdAt: Number(t.created_at),
      }),
    );
  return {
    id,
    slot: Number(row.slot),
    startingCents: Number(row.starting_cents),
    cashCents: Number(row.cash_cents),
    createdAt: Number(row.created_at),
    holdings,
    trades,
  };
}

export function listGames(playerId: number): Game[] {
  return db()
    .prepare("SELECT * FROM games WHERE player_id = ? ORDER BY slot")
    .all(playerId)
    .map(toGame);
}

/** Null when the game doesn't exist or belongs to someone else. */
export function findGame(playerId: number, gameId: string): Game | null {
  const row = db()
    .prepare("SELECT * FROM games WHERE id = ? AND player_id = ?")
    .get(gameId, playerId);
  return row ? toGame(row) : null;
}

export function createGame(playerId: number, slot: number, startingCents: number): string {
  if (!SLOTS.some((s) => s === slot)) throw new RuleError("That save slot doesn't exist.");
  if (!STARTING_CENTS.some((c) => c === startingCents)) {
    throw new RuleError("Choose one of the starting amounts.");
  }
  if (db().prepare("SELECT 1 FROM games WHERE player_id = ? AND slot = ?").get(playerId, slot)) {
    throw new RuleError("That save slot is already in use.");
  }
  const id = randomUUID();
  db()
    .prepare(
      `INSERT INTO games (id, player_id, slot, starting_cents, cash_cents, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(id, playerId, slot, startingCents, startingCents, Date.now());
  return id;
}

export function deleteGame(playerId: number, gameId: string) {
  db().prepare("DELETE FROM games WHERE id = ? AND player_id = ?").run(gameId, playerId);
}

let coinSymbols: { expires: number; symbols: Promise<Set<string>> } | null = null;

function tradableCoins(): Promise<Set<string>> {
  if (!coinSymbols || coinSymbols.expires < Date.now()) {
    const entry = {
      expires: Date.now() + COINS_CACHE_MS,
      symbols: getCoins().then((coins) => new Set(coins.map((c) => c.symbol))),
    };
    coinSymbols = entry;
    entry.symbols.catch(() => {
      if (coinSymbols === entry) coinSymbols = null;
    });
  }
  return coinSymbols.symbols;
}

/** Trades at the current Coinbase price. The browser never gets to say what the price is. */
export async function trade(
  playerId: number,
  gameId: string,
  side: Side,
  coin: string,
  cents: number | "all",
): Promise<Game> {
  if (side !== "buy" && side !== "sell") throw new RuleError("Choose buy or sell.");
  if (!findGame(playerId, gameId)) throw new RuleError("This game no longer exists.");

  let quote: { bid: number; ask: number };
  try {
    if (!(await tradableCoins()).has(coin)) throw new RuleError("That coin can't be traded.");
    quote = await getQuote(coin);
  } catch (error) {
    if (error instanceof RuleError) throw error;
    console.error("Failed to get a price:", error);
    throw new RuleError("Couldn't get a price from Coinbase. Nothing was traded, so try again.");
  }
  // As on a real exchange, you buy at the lowest offer and sell at the highest bid.
  const price = side === "buy" ? quote.ask : quote.bid;

  return transaction(() => {
    // Read again: the game may have changed while the price was loading.
    const game = findGame(playerId, gameId);
    if (!game) throw new RuleError("This game no longer exists.");
    const held = game.holdings.find((h) => h.coin === coin) ?? null;
    const fill =
      side === "buy" ? buy(coin, game.cashCents, held, cents, price) : sell(held, cents, price);

    const cashCents = game.cashCents + (side === "buy" ? -fill.cents : fill.cents);
    db().prepare("UPDATE games SET cash_cents = ? WHERE id = ?").run(cashCents, gameId);
    if (fill.holding) {
      db()
        .prepare(
          `INSERT INTO holdings (game_id, coin, quantity, cost_cents) VALUES (?, ?, ?, ?)
           ON CONFLICT DO UPDATE SET quantity = excluded.quantity, cost_cents = excluded.cost_cents`,
        )
        .run(gameId, coin, fill.holding.quantity, fill.holding.costCents);
    } else {
      db().prepare("DELETE FROM holdings WHERE game_id = ? AND coin = ?").run(gameId, coin);
    }
    db()
      .prepare(
        `INSERT INTO trades (game_id, side, coin, quantity, price, cents, profit_cents, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(gameId, side, coin, fill.quantity, price, fill.cents, fill.profitCents, Date.now());
    return findGame(playerId, gameId)!;
  });
}
