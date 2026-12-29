"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Game } from "@/lib/game";
import { RuleError, type Side } from "@/lib/rules";
import * as chat from "@/lib/server/chat";
import * as games from "@/lib/server/games";
import * as moderation from "@/lib/server/moderation";
import * as players from "@/lib/server/players";
import { tradableCoins } from "@/lib/server/prices";
import { setCoin } from "@/lib/server/rooms";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Sends broken rules back as messages. Anything else is a real failure and is thrown. */
async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof RuleError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function createPlayer(nickname: string): Promise<Result<string>> {
  return attempt(() => players.createPlayer(String(nickname)));
}

export async function signIn(code: string): Promise<Result<void>> {
  return attempt(() => players.signInWithCode(String(code)));
}

export async function signOut(): Promise<void> {
  await players.endSession();
  redirect("/");
}

export async function newRecoveryCode(): Promise<Result<string>> {
  return attempt(async () => players.replaceCode(await players.requirePlayer()));
}

export async function startGame(slot: number, startingCents: number): Promise<Result<void>> {
  const result = await attempt(async () =>
    games.createGame((await players.requirePlayer()).id, slot, startingCents),
  );
  if (!result.ok) return result;
  redirect(`/play/${result.value}`);
}

export async function deleteGame(gameId: string): Promise<Result<void>> {
  const result = await attempt(async () =>
    games.deleteGame((await players.requirePlayer()).id, String(gameId)),
  );
  if (!result.ok) return result;
  redirect("/");
}

/** Changes a game the player owns and returns it as it is now. */
async function change(work: (playerId: number) => Game | Promise<Game>): Promise<Result<Game>> {
  const result = await attempt(async () => work((await players.requirePlayer()).id));
  // Without this, the browser's Back button could bring back a page with the old balance.
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function placeOrder(
  gameId: string,
  side: Side,
  coin: string,
  cents: number | "all",
): Promise<Result<Game>> {
  return change((id) => games.trade(id, String(gameId), side, String(coin), cents));
}

export async function cashOut(gameId: string, cents: number | "all"): Promise<Result<Game>> {
  return change((id) => games.cashOut(id, String(gameId), cents));
}

export async function buyItem(gameId: string, itemId: string): Promise<Result<Game>> {
  return change((id) => games.buyItem(id, String(gameId), String(itemId)));
}

export async function updateLevel(gameId: string): Promise<Result<Game>> {
  return change((id) => games.updateLevel(id, String(gameId)));
}

/** Tells people watching which coin the player is looking at. */
export async function showCoin(gameId: string, coin: string): Promise<Result<void>> {
  return attempt(async () => {
    const player = await players.requirePlayer();
    if (!games.findGame(player.id, String(gameId))) throw new RuleError("This game no longer exists.");
    if (!(await tradableCoins()).has(coin)) throw new RuleError("That coin can't be shown.");
    setCoin(gameId, coin);
  });
}

export async function sendMessage(gameId: string, text: string): Promise<Result<void>> {
  return attempt(async () =>
    chat.sendMessage(await players.requirePlayer(), String(gameId), String(text)),
  );
}

export async function deleteMessage(gameId: string, messageId: number): Promise<Result<void>> {
  return attempt(async () =>
    chat.deleteMessage(await players.requirePlayer(), String(gameId), Number(messageId)),
  );
}

/** Returns everyone the player has muted. */
export async function muteAuthor(gameId: string, messageId: number): Promise<Result<string[]>> {
  return attempt(async () =>
    chat.muteAuthor(await players.requirePlayer(), String(gameId), Number(messageId)),
  );
}

/** Returns everyone the player still has muted. */
export async function unmute(nickname: string): Promise<Result<string[]>> {
  return attempt(async () => chat.unmute(await players.requirePlayer(), String(nickname)));
}

/** For site moderators. Returns everyone who is blocked. */
export async function blockPlayer(nickname: string): Promise<Result<string[]>> {
  return attempt(async () =>
    moderation.blockPlayer(await players.requirePlayer(), String(nickname)),
  );
}

/** For site moderators. Returns everyone who is still blocked. */
export async function unblockPlayer(nickname: string): Promise<Result<string[]>> {
  return attempt(async () =>
    moderation.unblockPlayer(await players.requirePlayer(), String(nickname)),
  );
}
