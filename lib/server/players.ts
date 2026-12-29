import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { RuleError } from "../rules";
import { db } from "./db";
import { allow } from "./limits";
import { hasBlockedWord } from "./words";

export interface Player {
  id: number;
  nickname: string;
}

const COOKIE = "session";
const HOUR_MS = 60 * 60_000;
const YEAR_SECONDS = 365 * 24 * 60 * 60;
// No 0/O or 1/I/L, which are easy to mix up when copying by hand.
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

// Codes and tokens are long and random, so a plain hash is enough to protect them.
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

function newCode(): string {
  const letters = Array.from({ length: 16 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]);
  return letters.join("").replace(/(.{4})(?=.)/g, "$1-");
}

/** Site moderators are named in the MODERATORS setting, separated by commas. */
export function isModerator(nickname: string): boolean {
  const names = (process.env.MODERATORS ?? "").split(",").map((name) => name.trim().toLowerCase());
  return names.includes(nickname.toLowerCase());
}

let warned = false;

/**
 * Limits how often one visitor can do something, by the address Render's network is expected to
 * put in this header. It is missing on a local computer, where there is no limit.
 */
async function limitVisitor(action: string, max: number) {
  const address = (await headers()).get("cf-connecting-ip");
  if (!address && process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.warn("No cf-connecting-ip header: signup and sign-in limits are off.");
  }
  if (address && !allow(`${action}:${address}`, max, HOUR_MS)) {
    throw new RuleError("Too many tries from your connection. Try again in an hour.");
  }
}

/** Names that could pass for the game itself. */
function isReserved(nickname: string): boolean {
  const plain = nickname.toLowerCase().replace(/[_-]/g, "");
  return /anderson|^admin|moderator|^system$|^support$/.test(plain);
}

async function startSession(playerId: number) {
  const token = randomBytes(32).toString("base64url");
  db()
    .prepare("INSERT INTO sessions (token_hash, player_id, created_at) VALUES (?, ?, ?)")
    .run(hash(token), playerId, Date.now());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    maxAge: YEAR_SECONDS,
    path: "/",
  });
}

export async function currentPlayer(): Promise<Player | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare(
      `SELECT players.id, players.nickname FROM sessions
       JOIN players ON players.id = sessions.player_id
       WHERE sessions.token_hash = ? AND sessions.created_at > ? AND players.blocked_at IS NULL`,
    )
    .get(hash(token), Date.now() - YEAR_SECONDS * 1000);
  return row ? { id: Number(row.id), nickname: String(row.nickname) } : null;
}

export async function requirePlayer(): Promise<Player> {
  const player = await currentPlayer();
  if (!player) throw new RuleError("You've been signed out. Go back to the start screen to sign in.");
  return player;
}

/** Creates a player, signs them in, and returns their recovery code. */
export async function createPlayer(input: string): Promise<string> {
  const nickname = input.trim();
  if (!/^[\p{L}\p{N}_-]{3,20}$/u.test(nickname)) {
    throw new RuleError("Use 3 to 20 letters, numbers, dashes or underscores, with no spaces.");
  }
  // A moderator's nickname that nobody has yet must not go to whoever asks for it first.
  if (isReserved(nickname) || isModerator(nickname) || hasBlockedWord(nickname)) {
    throw new RuleError("That nickname isn't allowed. Try another.");
  }
  if (db().prepare("SELECT 1 FROM players WHERE nickname = ?").get(nickname)) {
    throw new RuleError("That nickname is taken.");
  }
  await limitVisitor("create", 5);
  const code = newCode();
  const { lastInsertRowid } = db()
    .prepare("INSERT INTO players (nickname, code_hash, created_at) VALUES (?, ?, ?)")
    .run(nickname, hash(normalizeCode(code)), Date.now());
  await startSession(Number(lastInsertRowid));
  return code;
}

export async function signInWithCode(code: string) {
  await limitVisitor("sign-in", 30);
  const row = db()
    .prepare("SELECT id, blocked_at FROM players WHERE code_hash = ?")
    .get(hash(normalizeCode(code)));
  if (!row) throw new RuleError("That recovery code doesn't match any player.");
  if (row.blocked_at !== null) throw new RuleError("This player has been blocked.");
  await startSession(Number(row.id));
}

/** Replaces the player's recovery code. The old one stops working. */
export function replaceCode(player: Player): string {
  const code = newCode();
  db()
    .prepare("UPDATE players SET code_hash = ? WHERE id = ?")
    .run(hash(normalizeCode(code)), player.id);
  return code;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token));
  jar.delete(COOKIE);
}
