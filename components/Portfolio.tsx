import { dollars, price as formatPrice, quantity, signedDollars, signedPercent } from "@/lib/format";
import type { Game } from "@/lib/game";
import type { Coin } from "@/lib/markets";
import { totalCents } from "@/lib/life";
import { MIN_ORDER_CENTS } from "@/lib/rules";

interface Props {
  game: Game;
  /** What everything is worth, or null while prices load. */
  worth: number | null;
  prices: Record<string, number>;
  coins: Map<string, Coin>;
  onSelectCoin: (coin: Coin) => void;
}

const tone = (value: number) => (value > 0 ? "up" : value < 0 ? "down" : undefined);

export default function Portfolio({ game, worth, prices, coins, onSelectCoin }: Props) {
  const gain = worth === null ? null : totalCents(game, worth) - game.startingCents;
  const holdings = game.holdings
    .map((h) => ({ ...h, value: prices[h.coin] === undefined ? null : Math.round(h.quantity * prices[h.coin] * 100) }))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  return (
    <>
      <section className="box stack" aria-label="Portfolio">
        <div>
          <h2>Portfolio</h2>
          <p className="worth num">{worth === null ? "…" : dollars(worth)}</p>
          {gain !== null && (
            <p className={`num ${tone(gain) ?? "muted"}`}>
              {signedDollars(gain)} ({signedPercent((gain / game.startingCents) * 100)}) since the start
            </p>
          )}
        </div>
        <dl className="facts num">
          <dt>Cash</dt>
          <dd>{dollars(game.cashCents)}</dd>
          <dt>Cashed out so far</dt>
          <dd>{dollars(game.cashedOutCents)}</dd>
          <dt>Started with</dt>
          <dd>{dollars(game.startingCents)}</dd>
        </dl>
        {worth !== null && worth < MIN_ORDER_CENTS && (
          <p>You have nothing left to trade with. You can start a new game from All saves.</p>
        )}
        {holdings.length === 0 ? (
          <p className="muted">You don’t own any coins yet.</p>
        ) : (
          <ul className="list num">
            {holdings.map(({ coin: symbol, quantity: amount, costCents, value }) => {
              const coin = coins.get(symbol);
              const profit = value === null ? null : value - costCents;
              return (
                <li key={symbol}>
                  <div>
                    <button
                      type="button"
                      className="coin-link"
                      disabled={!coin}
                      onClick={() => coin && onSelectCoin(coin)}
                    >
                      {coin?.name ?? symbol}
                    </button>
                    <p className="muted">
                      {quantity(amount)} {symbol}
                    </p>
                  </div>
                  <div>
                    <p>{value === null ? "…" : dollars(value)}</p>
                    {profit !== null && (
                      <p className={tone(profit) ?? "muted"}>
                        {signedDollars(profit)}
                        {costCents > 0 && ` (${signedPercent((profit / costCents) * 100)})`}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {game.trades.length > 0 && (
        <section className="box" aria-label="Recent trades">
          <h2>Recent trades</h2>
          <ul className="list num">
            {game.trades.slice(0, 8).map((trade) => (
              <li key={trade.id}>
                <div>
                  <p>
                    {trade.side === "buy" ? "Bought" : "Sold"} {quantity(trade.quantity)} {trade.coin}
                  </p>
                  <p className="muted">at ${formatPrice(trade.price, coins.get(trade.coin)?.decimals ?? 2)}</p>
                </div>
                <div>
                  <p>{dollars(trade.cents)}</p>
                  {trade.profitCents !== null && (
                    <p className={tone(trade.profitCents) ?? "muted"}>{signedDollars(trade.profitCents)}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
