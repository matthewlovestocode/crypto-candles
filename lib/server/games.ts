import { randomUUID } from "node:crypto";
import { getOrderBook } from "../coinbase";
import type { Game, GameTrade, Standing } from "../game";
import { checkCashOut, checkPurchase, currentHome, levelFor, totalCents } from "../life";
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
import { getBids, tradableCoins } from "./prices";
import { closeRoom, playingGames, publish } from "./rooms";

const RECENT_TRADES = 20;
const LEADERS = 50;
const STANDINGS_CACHE_MS = 5_000;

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
  const { changes } = db()
    .prepare("DELETE FROM games WHERE id = ? AND player_id = ?")
    .run(gameId, playerId);
  if (changes) closeRoom(gameId);
}

/**
 * Changes a game, saving everything or nothing, then tells everyone who has it open. `work` gets
 * the game as it is now, which may have changed while prices were loading.
 */
function change(playerId: number, gameId: string, work: (game: Game) => void): Game {
  const game = transaction(() => {
    work(requireGame(playerId, gameId));
    return requireGame(playerId, gameId);
  });
  publish(gameId);
  return game;
}

/** Trades against Coinbase's current offers. The browser never gets to say what the price is. */
export async function trade(
  playerId: number,
  gameId: string,
  side: Side,
  coin: string,
  cents: number | "all",
): Promise<Game> {
  if (side !== "buy" && side !== "sell") throw new RuleError("Choose buy or sell.");
  requireGame(playerId, gameId);

  let book: Awaited<ReturnType<typeof getOrderBook>>;
  try {
    if (!(await tradableCoins()).has(coin)) throw new RuleError("That coin can't be traded.");
    book = await getOrderBook(coin);
  } catch (error) {
    if (error instanceof RuleError) throw error;
    console.error("Failed to get a price:", error);
    throw new RuleError("Couldn't get a price from Coinbase. Nothing was traded, so try again.");
  }

  return change(playerId, gameId, (game) => {
    const held = game.holdings.find((h) => h.coin === coin) ?? null;
    const fill =
      side === "buy" ? buy(coin, game.cashCents, held, cents, book.asks) : sell(held, cents, book.bids);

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
      .run(gameId, side, coin, fill.quantity, fill.cents / 100 / fill.quantity, fill.cents, fill.profitCents, Date.now());
  });
}

/** Moves trading cash to spending money. It can't go back. */
export function cashOut(playerId: number, gameId: string, cents: number | "all"): Game {
  return change(playerId, gameId, (game) => {
    const amount = checkCashOut(game, cents);
    db()
      .prepare(
        `UPDATE games SET cash_cents = cash_cents - ?, wallet_cents = wallet_cents + ?,
         cashed_out_cents = cashed_out_cents + ? WHERE id = ?`,
      )
      .run(amount, amount, amount, gameId);
  });
}

export function buyItem(playerId: number, gameId: string, itemId: string): Game {
  return change(playerId, gameId, (game) => {
    const price = checkPurchase(game, itemId);
    db().prepare("UPDATE games SET wallet_cents = wallet_cents - ? WHERE id = ?").run(price, gameId);
    db()
      .prepare("INSERT INTO purchases (game_id, item, cents, created_at) VALUES (?, ?, ?, ?)")
      .run(gameId, itemId, price, Date.now());
  });
}

/** Raises the game's level if its value at current prices has earned a higher one. */
export async function updateLevel(playerId: number, gameId: string): Promise<Game> {
  const prices = await getBids(requireGame(playerId, gameId).holdings.map((h) => h.coin));
  return change(playerId, gameId, (game) => {
    const worth = netWorthCents(game.cashCents, game.holdings, prices);
    // Null means a price is missing, so the level can't be judged yet. The next check may work.
    if (worth === null) return;
    const level = levelFor(totalCents(game, worth), game.startingCents);
    db().prepare("UPDATE games SET level = max(level, ?) WHERE id = ?").run(level, gameId);
  });
}

/** Any game, for anyone to watch, unless its player is blocked. */
export function findPublicGame(
  gameId: string,
): { game: Game; playerId: number; nickname: string } | null {
  const row = db()
    .prepare(
      `SELECT games.*, players.nickname FROM games
       JOIN players ON players.id = games.player_id
       WHERE games.id = ? AND players.blocked_at IS NULL`,
    )
    .get(gameId);
  return row
    ? { game: toGame(row), playerId: Number(row.player_id), nickname: String(row.nickname) }
    : null;
}

interface Standings {
  /** Best percent gain first. Games join the ranking with their first trade. */
  leaders: Standing[];
  playing: Standing[];
}

async function loadStandings(): Promise<Standings> {
  const rows = db()
    .prepare(
      `SELECT games.*, players.nickname,
         EXISTS (SELECT 1 FROM trades WHERE trades.game_id = games.id) AS traded
       FROM games JOIN players ON players.id = games.player_id
       WHERE players.blocked_at IS NULL`,
    )
    .all();
  const holdings = db().prepare("SELECT game_id, coin, quantity, cost_cents FROM holdings").all();
  const byGame = Map.groupBy(holdings, (h) => String(h.game_id));
  const owned = Map.groupBy(db().prepare("SELECT game_id, item FROM purchases").all(), (p) =>
    String(p.game_id),
  );
  const prices = await getBids([...new Set(holdings.map((h) => String(h.coin)))]);
  const online = playingGames();

  const standings = rows.map((row) => {
    const id = String(row.id);
    const worth = netWorthCents(
      Number(row.cash_cents),
      (byGame.get(id) ?? []).map((h) => ({
        coin: String(h.coin),
        quantity: Number(h.quantity),
        costCents: Number(h.cost_cents),
      })),
      prices,
    );
    const starting = Number(row.starting_cents);
    const items = (owned.get(id) ?? []).map((p) => String(p.item));
    return {
      traded: Boolean(row.traded),
      standing: {
        id,
        nickname: String(row.nickname),
        level: Number(row.level),
        home: currentHome({ owned: items }).name,
        startingCents: starting,
        gainPercent:
          worth === null
            ? null
            : ((worth + Number(row.cashed_out_cents)) / starting - 1) * 100,
      } satisfies Standing,
    };
  });
  const byGain = (a: Standing, b: Standing) =>
    (b.gainPercent ?? -Infinity) - (a.gainPercent ?? -Infinity);
  return {
    leaders: standings
      .filter(({ traded, standing }) => traded && standing.gainPercent !== null)
      .map(({ standing }) => standing)
      .sort(byGain)
      .slice(0, LEADERS),
    playing: standings
      .map(({ standing }) => standing)
      .filter(({ id }) => online.has(id))
      .sort(byGain)
      .slice(0, LEADERS),
  };
}

let standings: { expires: number; value: Promise<Standings> } | null = null;

/** Shared between visitors for a few seconds, because it reads every game. */
export function getStandings(): Promise<Standings> {
  if (!standings || standings.expires < Date.now()) {
    const entry = { expires: Date.now() + STANDINGS_CACHE_MS, value: loadStandings() };
    standings = entry;
    entry.value.catch(() => {
      if (standings === entry) standings = null;
    });
  }
  return standings.value;
}
