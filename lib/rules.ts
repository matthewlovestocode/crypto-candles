/** The game's money rules. Cash is whole cents; coin quantities are fractional. */

export const SLOTS = [1, 2, 3] as const;
export const STARTING_CENTS = [1_000_00, 10_000_00, 100_000_00] as const;
export const MIN_ORDER_CENTS = 1_00;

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

function checkOrder(cents: number, price: number) {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RuleError("Enter an amount in dollars.");
  if (!Number.isFinite(price) || price <= 0) throw new RuleError("There's no price for this coin right now.");
}

/** `cents` is how much to spend, or "all" for all the cash. */
export function buy(
  coin: string,
  cashCents: number,
  held: Holding | null,
  cents: number | "all",
  price: number,
): Fill {
  const spend = cents === "all" ? cashCents : cents;
  checkOrder(spend, price);
  if (spend > cashCents) throw new RuleError("You don't have that much cash.");
  if (spend < MIN_ORDER_CENTS) throw new RuleError("The smallest order is $1.");
  const quantity = spend / 100 / price;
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
export function sell(held: Holding | null, cents: number | "all", price: number): Fill {
  if (!held) throw new RuleError("You don't own any of this coin.");
  const worth = held.quantity * price * 100;
  const wanted = cents === "all" ? 0 : cents;
  checkOrder(wanted, price);
  // Allow for the price slipping by under a cent since the player looked.
  if (wanted > worth + 1) throw new RuleError("You don't own that much of this coin.");
  if (cents !== "all" && wanted < MIN_ORDER_CENTS) throw new RuleError("The smallest order is $1.");

  // Selling to within a cent of everything sells everything, so no dust is left behind.
  if (cents === "all" || worth - wanted < 1) {
    const received = Math.floor(worth + 1e-6);
    return {
      quantity: held.quantity,
      cents: received,
      holding: null,
      profitCents: received - held.costCents,
    };
  }
  const quantity = wanted / 100 / price;
  const cost = Math.round(held.costCents * (quantity / held.quantity));
  return {
    quantity,
    cents: wanted,
    holding: { ...held, quantity: held.quantity - quantity, costCents: held.costCents - cost },
    profitCents: wanted - cost,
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
