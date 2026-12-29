import type { Game } from "./game";
import { MIN_ORDER_CENTS, RuleError } from "./rules";

/**
 * The life ladder. Every amount is a multiple of the game's starting money, so each starting
 * amount is equally hard.
 */

/** The total needed for level 1, 2, 3 and so on. */
const LEVELS = [1, 1.05, 1.25, 2, 5, 10];
export const MAX_LEVEL = LEVELS.length;

export interface Item {
  id: string;
  name: string;
  level: number;
  price: number;
}

/** Bought in this order. Everyone starts on the couch. */
export const HOMES = [
  { id: "couch", name: "Friend’s couch", level: 1, price: 0 },
  { id: "room", name: "Rented room", level: 2, price: 0.04 },
  { id: "apartment", name: "Apartment", level: 3, price: 0.15 },
  { id: "house", name: "House", level: 4, price: 0.6 },
  { id: "penthouse", name: "Penthouse", level: 5, price: 2 },
  { id: "island", name: "Private island", level: 6, price: 5 },
] as const satisfies Item[];

export const THINGS = [
  { id: "espresso", name: "Espresso machine", level: 1, price: 0.01 },
  { id: "watch", name: "Wristwatch", level: 2, price: 0.03 },
  { id: "motorbike", name: "Motorbike", level: 3, price: 0.1 },
  { id: "car", name: "Sports car", level: 4, price: 0.4 },
  { id: "art", name: "Art collection", level: 5, price: 1 },
  { id: "yacht", name: "Yacht", level: 6, price: 2 },
] as const satisfies Item[];

export type HomeId = (typeof HOMES)[number]["id"];
export type ThingId = (typeof THINGS)[number]["id"];

export const priceCents = (item: Item, startingCents: number) =>
  Math.round(item.price * startingCents);

export const levelCents = (level: number, startingCents: number) =>
  Math.round(LEVELS[level - 1] * startingCents);

/** What a game is scored on: the portfolio plus everything ever cashed out, spent or not. */
export const totalCents = (game: Game, netWorth: number) => netWorth + game.cashedOutCents;

/** The level a total earns. Levels never drop, so a game keeps the highest it has reached. */
export function levelFor(total: number, startingCents: number): number {
  let level = 1;
  while (level < MAX_LEVEL && total >= levelCents(level + 1, startingCents)) level++;
  return level;
}

export function currentHome(game: Pick<Game, "owned">) {
  return HOMES.findLast((home) => home.price === 0 || game.owned.includes(home.id)) ?? HOMES[0];
}

export function nextHome(game: Game) {
  return HOMES[HOMES.indexOf(currentHome(game)) + 1] ?? null;
}

/** The amount to move from trading cash to spending money. */
export function checkCashOut(game: Game, cents: number | "all"): number {
  const amount = cents === "all" ? game.cashCents : cents;
  if (!Number.isSafeInteger(amount)) throw new RuleError("Enter an amount in dollars.");
  if (amount < MIN_ORDER_CENTS) throw new RuleError("The smallest amount to cash out is $1.");
  if (amount > game.cashCents) {
    throw new RuleError("You don't have that much cash. Sell some coins first.");
  }
  return amount;
}

/** The price of an item the player may buy now. */
export function checkPurchase(game: Game, itemId: string): number {
  const item = [...HOMES, ...THINGS].find((i) => i.id === itemId);
  if (!item || item.price === 0) throw new RuleError("That isn't for sale.");
  if (game.owned.includes(item.id)) throw new RuleError("You already own that.");
  if (game.level < item.level) throw new RuleError(`You need level ${item.level} for that.`);
  if (HOMES.some((h) => h.id === item.id) && nextHome(game)?.id !== item.id) {
    throw new RuleError("Homes are bought in order, one step at a time.");
  }
  const price = priceCents(item, game.startingCents);
  if (price > game.walletCents) throw new RuleError("You need more spending money. Cash out first.");
  return price;
}
