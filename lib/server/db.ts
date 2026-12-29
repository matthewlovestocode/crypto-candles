import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY,
    nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,
    code_hash TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
    starting_cents INTEGER NOT NULL,
    cash_cents INTEGER NOT NULL CHECK (cash_cents >= 0),
    created_at INTEGER NOT NULL,
    UNIQUE (player_id, slot)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS holdings (
    game_id TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    coin TEXT NOT NULL,
    quantity REAL NOT NULL CHECK (quantity > 0),
    cost_cents INTEGER NOT NULL,
    PRIMARY KEY (game_id, coin)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY,
    game_id TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
    coin TEXT NOT NULL,
    quantity REAL NOT NULL,
    price REAL NOT NULL,
    cents INTEGER NOT NULL,
    profit_cents INTEGER,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE INDEX IF NOT EXISTS trades_by_game ON trades (game_id, id);
`;

/** Changes made since the first version. Each runs once per database; only ever add to the end. */
const MIGRATIONS = [
  `
  ALTER TABLE games ADD COLUMN wallet_cents INTEGER NOT NULL DEFAULT 0 CHECK (wallet_cents >= 0);
  ALTER TABLE games ADD COLUMN cashed_out_cents INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE games ADD COLUMN level INTEGER NOT NULL DEFAULT 1;

  CREATE TABLE purchases (
    game_id TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    item TEXT NOT NULL,
    cents INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (game_id, item)
  ) STRICT;
  `,
  `
  CREATE TABLE messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX messages_by_game ON messages (game_id, id);

  CREATE TABLE mutes (
    owner_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    PRIMARY KEY (owner_id, player_id)
  ) STRICT;
  `,
  `ALTER TABLE players ADD COLUMN blocked_at INTEGER;`,
];

function migrate(database: DatabaseSync) {
  const done = Number(database.prepare("PRAGMA user_version").get()!.user_version);
  MIGRATIONS.slice(done).forEach((sql, index) => {
    database.exec(`BEGIN IMMEDIATE; ${sql} PRAGMA user_version = ${done + index + 1}; COMMIT;`);
  });
}

export const dataDir = () => process.env.DATA_DIR ?? path.join(process.cwd(), "data");

// Kept on globalThis so reloading code in development doesn't open it again.
const shared = globalThis as unknown as { gameDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (!shared.gameDb) {
    const dir = dataDir();
    mkdirSync(dir, { recursive: true });
    const database = new DatabaseSync(path.join(dir, "game.db"));
    database.exec(SCHEMA);
    migrate(database);
    shared.gameDb = database;
  }
  return shared.gameDb;
}

/** Runs `work` so that either all of its changes are saved or none are. It must not be async. */
export function transaction<T>(work: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db().exec("COMMIT");
    return result;
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}
