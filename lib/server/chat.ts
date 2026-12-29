import type { ChatMessage } from "../game";
import { MAX_MESSAGE_LENGTH, RuleError } from "../rules";
import { db, transaction } from "./db";
import { allow } from "./limits";
import { isModerator, type Player } from "./players";
import { publish } from "./rooms";
import { cleanLine, hasBlockedWord, hasLink } from "./words";

/** How many messages each game keeps. */
const KEEP = 100;

const SELECT = `
  SELECT messages.id, messages.text, messages.created_at, players.nickname,
    messages.player_id = games.player_id AS from_player
  FROM messages
  JOIN players ON players.id = messages.player_id
  JOIN games ON games.id = messages.game_id`;

const toMessage = (row: Record<string, unknown>): ChatMessage => ({
  id: Number(row.id),
  nickname: String(row.nickname),
  text: String(row.text),
  createdAt: Number(row.created_at),
  fromPlayer: Boolean(row.from_player),
});

/** Oldest first. */
export function listMessages(gameId: string): ChatMessage[] {
  return db()
    .prepare(`${SELECT} WHERE messages.game_id = ? ORDER BY messages.id`)
    .all(gameId)
    .map(toMessage);
}

function gameOwner(gameId: string): number {
  const row = db().prepare("SELECT player_id FROM games WHERE id = ?").get(gameId);
  if (!row) throw new RuleError("This game no longer exists.");
  return Number(row.player_id);
}

export function sendMessage(player: Player, gameId: string, input: string) {
  const owner = gameOwner(gameId);
  const text = cleanLine(input);
  if (!text) throw new RuleError("Type a message first.");
  if (text.length > MAX_MESSAGE_LENGTH) {
    throw new RuleError(`Messages can be up to ${MAX_MESSAGE_LENGTH} characters.`);
  }
  if (db().prepare("SELECT 1 FROM mutes WHERE owner_id = ? AND player_id = ?").get(owner, player.id)) {
    throw new RuleError("The player has muted you in this chat.");
  }
  if (hasLink(text)) throw new RuleError("Links aren't allowed in chat.");
  if (hasBlockedWord(text)) throw new RuleError("That message has a word that isn't allowed here.");
  if (!allow(`chat-burst:${player.id}`, 3, 5_000) || !allow(`chat:${player.id}`, 15, 60_000)) {
    throw new RuleError("You're sending messages too fast. Wait a moment.");
  }

  const id = transaction(() => {
    const { lastInsertRowid } = db()
      .prepare("INSERT INTO messages (game_id, player_id, text, created_at) VALUES (?, ?, ?, ?)")
      .run(gameId, player.id, text, Date.now());
    db()
      .prepare(
        `DELETE FROM messages WHERE game_id = ? AND id NOT IN
         (SELECT id FROM messages WHERE game_id = ? ORDER BY id DESC LIMIT ?)`,
      )
      .run(gameId, gameId, KEEP);
    return lastInsertRowid;
  });
  const row = db().prepare(`${SELECT} WHERE messages.id = ?`).get(id)!;
  publish(gameId, { type: "message", message: toMessage(row) });
}

function findAuthor(gameId: string, messageId: number): number {
  const row = db()
    .prepare("SELECT player_id FROM messages WHERE id = ? AND game_id = ?")
    .get(messageId, gameId);
  if (!row) throw new RuleError("That message is already gone.");
  return Number(row.player_id);
}

/** For the person playing, site moderators, and whoever wrote the message. */
export function deleteMessage(player: Player, gameId: string, messageId: number) {
  const canModerate = gameOwner(gameId) === player.id || isModerator(player.nickname);
  if (!canModerate && findAuthor(gameId, messageId) !== player.id) {
    throw new RuleError("You can only delete your own messages.");
  }
  db().prepare("DELETE FROM messages WHERE id = ? AND game_id = ?").run(messageId, gameId);
  publish(gameId, { type: "chat" });
}

export function listMuted(player: Player): string[] {
  return db()
    .prepare(
      `SELECT players.nickname FROM mutes JOIN players ON players.id = mutes.player_id
       WHERE mutes.owner_id = ? ORDER BY players.nickname`,
    )
    .all(player.id)
    .map((row) => String(row.nickname));
}

/** Stops a message's author from chatting in any of the player's games, and removes their messages. */
export function muteAuthor(player: Player, gameId: string, messageId: number): string[] {
  if (gameOwner(gameId) !== player.id) throw new RuleError("Only the person playing can mute people.");
  const author = findAuthor(gameId, messageId);
  if (author === player.id) throw new RuleError("You can't mute yourself.");
  const affected = transaction(() => {
    db().prepare("INSERT OR IGNORE INTO mutes (owner_id, player_id) VALUES (?, ?)").run(player.id, author);
    return db()
      .prepare(
        `DELETE FROM messages WHERE player_id = ? AND game_id IN
         (SELECT id FROM games WHERE player_id = ?) RETURNING game_id`,
      )
      .all(author, player.id);
  });
  new Set(affected.map((row) => String(row.game_id))).forEach((id) => publish(id, { type: "chat" }));
  return listMuted(player);
}

export function unmute(player: Player, nickname: string): string[] {
  db()
    .prepare(
      `DELETE FROM mutes WHERE owner_id = ? AND player_id =
       (SELECT id FROM players WHERE nickname = ?)`,
    )
    .run(player.id, nickname);
  return listMuted(player);
}
