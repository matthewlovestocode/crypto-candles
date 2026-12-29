import { RuleError } from "../rules";
import { db, transaction } from "./db";
import { isModerator, type Player } from "./players";
import { closeRoom, publish } from "./rooms";

function requireModerator(player: Player) {
  if (!isModerator(player.nickname)) throw new RuleError("Only a site moderator can do that.");
}

export function listBlocked(player: Player): string[] {
  requireModerator(player);
  return db()
    .prepare("SELECT nickname FROM players WHERE blocked_at IS NOT NULL ORDER BY nickname")
    .all()
    .map((row) => String(row.nickname));
}

/** Signs a player out for good, hides their games and removes everything they said. */
export function blockPlayer(player: Player, nickname: string): string[] {
  requireModerator(player);
  if (isModerator(nickname)) throw new RuleError("Moderators can't be blocked.");
  const row = db().prepare("SELECT id FROM players WHERE nickname = ?").get(nickname);
  if (!row) throw new RuleError("There's no player with that nickname.");
  const id = Number(row.id);

  const chats = transaction(() => {
    db().prepare("UPDATE players SET blocked_at = ? WHERE id = ?").run(Date.now(), id);
    db().prepare("DELETE FROM sessions WHERE player_id = ?").run(id);
    return db().prepare("DELETE FROM messages WHERE player_id = ? RETURNING game_id").all(id);
  });
  new Set(chats.map((chat) => String(chat.game_id))).forEach((game) => publish(game, { type: "chat" }));
  db()
    .prepare("SELECT id FROM games WHERE player_id = ?")
    .all(id)
    .forEach((game) => closeRoom(String(game.id)));
  return listBlocked(player);
}

/** Lets a player back in with their recovery code. Their games are kept; their messages aren't. */
export function unblockPlayer(player: Player, nickname: string): string[] {
  requireModerator(player);
  db().prepare("UPDATE players SET blocked_at = NULL WHERE nickname = ?").run(nickname);
  return listBlocked(player);
}
