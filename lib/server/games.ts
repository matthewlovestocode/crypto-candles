import { randomUUID } from "node:crypto";
import { getCoins, getQuote } from "../coinbase";
import type { Game, GameTrade } from "../game";
import { checkCashOut, checkPurchase, levelFor, totalCents } from "../life";
import {
  buy,
  sell,
  netWorthCents,
  RuleError,
  SLOTS,
  STARTING_CENTS,
  type Holding,
  type Side,
} from "../rules";
import { db, transaction } from "./db";

const RECENT_TRADES = 20;
const COINS_CACHE_MS = 10 * 60_000;
const BID_CACHE_MS = 5_000;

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
    walletCents: Number(row.wallet_cents),
    cashedOutCents: Number(row.cashed_out_cents),
    level: Number(row.level),
    owned: db()
      .prepare("SELECT item FROM purchases WHERE game_id = ? ORDER BY created_at")
      .all(id)
      .map((p) => String(p.item)),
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

function requireGame(playerId: number, gameId: string): Game {
  const game = findGame(playerId, gameId);
  if (!game) throw new RuleError("This game no longer exists.");
  return game;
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
  requireGame(playerId, gameId);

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
    const game = requireGame(playerId, gameId);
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
    return requireGame(playerId, gameId);
  });
}

/** Moves trading cash to spending money. It can't go back. */
export function cashOut(playerId: number, gameId: string, cents: number | "all"): Game {
  return transaction(() => {
    const amount = checkCashOut(requireGame(playerId, gameId), cents);
    db()
      .prepare(
        `UPDATE games SET cash_cents = cash_cents - ?, wallet_cents = wallet_cents + ?,
         cashed_out_cents = cashed_out_cents + ? WHERE id = ?`,
      )
      .run(amount, amount, amount, gameId);
    return requireGame(playerId, gameId);
  });
}

export function buyItem(playerId: number, gameId: string, itemId: string): Game {
  return transaction(() => {
    const price = checkPurchase(requireGame(playerId, gameId), itemId);
    db().prepare("UPDATE games SET wallet_cents = wallet_cents - ? WHERE id = ?").run(price, gameId);
    db()
      .prepare("INSERT INTO purchases (game_id, item, cents, created_at) VALUES (?, ?, ?, ?)")
      .run(gameId, itemId, price, Date.now());
    return requireGame(playerId, gameId);
  });
}

const bids = new Map<string, { expires: number; bid: Promise<number> }>();

/** A recent selling price, shared between games for a few seconds to limit requests. */
function recentBid(coin: string): Promise<number> {
  const hit = bids.get(coin);
  if (hit && hit.expires > Date.now()) return hit.bid;
  const bid = getQuote(coin).then((quote) => quote.bid);
  bids.set(coin, { expires: Date.now() + BID_CACHE_MS, bid });
  bid.catch(() => bids.delete(coin));
  return bid;
}

/** Raises the game's level if its value at current prices has earned a higher one. */
export async function updateLevel(playerId: number, gameId: string): Promise<Game> {
  const prices: Record<string, number> = {};
  try {
    // One at a time, because Coinbase limits how fast prices can be requested.
    for (const { coin } of requireGame(playerId, gameId).holdings) {
      prices[coin] = await recentBid(coin);
    }
  } catch (error) {
    if (error instanceof RuleError) throw error;
    console.error("Failed to value a game:", error);
    throw new RuleError("Couldn't get prices from Coinbase.");
  }
  return transaction(() => {
    const game = requireGame(playerId, gameId);
    const worth = netWorthCents(game.cashCents, game.holdings, prices);
    // Null means a coin was bought while the prices were loading; the next check will count it.
    if (worth === null) return game;
    const level = levelFor(totalCents(game, worth), game.startingCents);
    db().prepare("UPDATE games SET level = max(level, ?) WHERE id = ?").run(level, gameId);
    return requireGame(playerId, gameId);
  });
}
