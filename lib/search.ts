import type { Coin } from "./markets";

/** Lower is better; null means no match. */
function rank(coin: Coin, query: string): number | null {
  const symbol = coin.symbol.toLowerCase();
  const name = coin.name.toLowerCase();
  if (symbol === query || name === query) return 0;
  if (symbol.startsWith(query) || name.startsWith(query)) return 1;
  if (name.includes(` ${query}`)) return 2;
  if (symbol.includes(query) || name.includes(query)) return 3;
  return null;
}

/** Best matches first. Equal matches keep the order of `coins`. */
export function searchCoins(coins: Coin[], text: string): Coin[] {
  const query = text.trim().toLowerCase();
  if (!query) return coins;
  return coins
    .flatMap((coin) => {
      const score = rank(coin, query);
      return score === null ? [] : [{ coin, score }];
    })
    .sort((a, b) => a.score - b.score)
    .map(({ coin }) => coin);
}
