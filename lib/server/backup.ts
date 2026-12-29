import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { backup } from "node:sqlite";
import { dataDir, db } from "./db";

const KEEP = 3;
const CHECK_MS = 60 * 60_000;
const NAME = /^game-\d{4}-\d{2}-\d{2}\.db$/;

/** Copies the database once per day (UTC), keeping the latest few copies. */
export async function backUp(now = new Date()) {
  const dir = path.join(dataDir(), "backups");
  mkdirSync(dir, { recursive: true });
  const saved = () => readdirSync(dir).filter((file) => NAME.test(file)).sort();
  const name = `game-${now.toISOString().slice(0, 10)}.db`;
  if (saved().includes(name)) return;

  // Written under another name first, so a copy cut short never looks finished.
  const partial = path.join(dir, "partial.db");
  rmSync(partial, { force: true });
  await backup(db(), partial);
  renameSync(partial, path.join(dir, name));
  saved()
    .slice(0, -KEEP)
    .forEach((file) => rmSync(path.join(dir, file)));
}

export function startBackups() {
  const run = () => backUp().catch((error) => console.error("Backup failed:", error));
  void run();
  setInterval(run, CHECK_MS).unref();
}
