/** The game's money rules. Cash is whole cents; coin quantities are fractional. */

export const SLOTS = [1, 2, 3] as const;
export const STARTING_CENTS = [1_000_00, 10_000_00, 100_000_00] as const;
export const MIN_ORDER_CENTS = 1_00;
export const MAX_MESSAGE_LENGTH = 300;

export type Side = "buy" | "sell";

export interface Holding {
  coin: string;
  quantity: number;
  /** What the player paid for what they still hold. */
  costCents: number;
}

export interface Fill {
  quantity: number;
  /** Cash paid or received. */
  cents: number;
  /** The holding afterwards, or null when it is all sold. */
  holding: Holding | null;
  /** Gain or loss on a sale; null for a purchase. */
  profitCents: number | null;
}

/** A rule the player broke. The message is shown to them. */
export class RuleError extends Error {}

/** Offers from real traders, best price first: [price, how many coins]. */
export type Offers = [price: number, size: number][];

function checkAmount(cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RuleError("Enter an amount in dollars.");
  if (cents < MIN_ORDER_CENTS) throw new RuleError("The smallest order is $1.");
}

/**
 * How many coins it takes to use up `dollars`, going through the offers from the best price on.
 * This is why a big order in a quiet coin gets a worse price, as it would on a real exchange.
 */
function coinsFor(offers: Offers, dollars: number): number {
  let left = dollars;
  let coins = 0;
  for (const [price, size] of offers) {
    if (left <= price * size) return coins + left / price;
    left -= price * size;
    coins += size;
  }
  throw new RuleError("Not enough people are trading this coin right now. Try a smaller amount.");
}

/** What selling `coins` brings in, going through the offers from the best price on. */
function dollarsFor(offers: Offers, coins: number): number {
  let left = coins;
  let dollars = 0;
  for (const [price, size] of offers) {
    if (left <= size) return dollars + left * price;
    left -= size;
    dollars += size * price;
  }
  throw new RuleError("Not enough people are buying this coin right now. Try a smaller amount.");
}

/** `cents` is how much to spend, or "all" for all the cash. */
export function buy(
  coin: string,
  cashCents: number,
  held: Holding | null,
  cents: number | "all",
  asks: Offers,
): Fill {
  const spend = cents === "all" ? cashCents : cents;
  checkAmount(spend);
  if (spend > cashCents) throw new RuleError("You don't have that much cash.");
  const quantity = coinsFor(asks, spend / 100);
  return {
    quantity,
    cents: spend,
    holding: {
      coin,
      quantity: (held?.quantity ?? 0) + quantity,
      costCents: (held?.costCents ?? 0) + spend,
    },
    profitCents: null,
  };
}

/** `cents` is how many dollars' worth to sell, or "all" for the whole holding. */
export function sell(held: Holding | null, cents: number | "all", bids: Offers): Fill {
  if (!held) throw new RuleError("You don't own any of this coin.");
  if (cents !== "all") checkAmount(cents);

  const quantity = cents === "all" ? held.quantity : coinsFor(bids, cents / 100);
  // Allow for the price slipping a little since the player looked.
  if (quantity > held.quantity * 1.0001) {
    throw new RuleError("Yours would sell for less than that right now. Use All to sell everything.");
  }
  // Selling all but a sliver sells everything, so no dust is left behind.
  if (cents === "all" || quantity > held.quantity * 0.9999) {
    const received = Math.floor(dollarsFor(bids, held.quantity) * 100 + 1e-6);
    return {
      quantity: held.quantity,
      cents: received,
      holding: null,
      profitCents: received - held.costCents,
    };
  }
  const cost = Math.round(held.costCents * (quantity / held.quantity));
  return {
    quantity,
    cents,
    holding: { ...held, quantity: held.quantity - quantity, costCents: held.costCents - cost },
    profitCents: cents - cost,
  };
}

/** Cash plus what every holding would sell for, or null until all the prices are known. */
export function netWorthCents(
  cashCents: number,
  holdings: Holding[],
  prices: Record<string, number>,
): number | null {
  let total = cashCents;
  for (const { coin, quantity } of holdings) {
    if (prices[coin] === undefined) return null;
    total += quantity * prices[coin] * 100;
  }
  return Math.round(total);
}
