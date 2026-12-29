"use client";

import { useState, type FormEvent } from "react";
import { placeOrder } from "@/app/actions";
import { dollars, parseCents, price as formatPrice, quantity } from "@/lib/format";
import type { Game } from "@/lib/game";
import type { Coin } from "@/lib/markets";
import type { Side } from "@/lib/rules";

interface Props {
  game: Game;
  coin: Coin;
  /** What the coin could be sold for, once known. */
  price: number | undefined;
  onTraded: (game: Game) => void;
}

export default function OrderForm({ game, coin, price, onTraded }: Props) {
  const [side, setSide] = useState<Side>("buy");
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const held = game.holdings.find((h) => h.coin === coin.symbol);
  const available =
    side === "buy"
      ? game.cashCents
      : held && price !== undefined
        ? Math.floor(held.quantity * price * 100)
        : 0;
  const cents = all ? available : parseCents(text);

  function change(nextSide: Side) {
    setSide(nextSide);
    setText("");
    setAll(false);
    setMessage(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (cents === null) {
      setMessage({ text: "Enter an amount in dollars, such as 250.", failed: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await placeOrder(game.id, side, coin.symbol, all ? "all" : cents);
      if (result.ok) {
        const trade = result.value.trades[0];
        onTraded(result.value);
        setText("");
        setAll(false);
        setMessage({
          text: `${side === "buy" ? "Bought" : "Sold"} ${quantity(trade.quantity)} ${coin.symbol} for ${dollars(trade.cents)} at $${formatPrice(trade.price, coin.decimals)} each.`,
          failed: false,
        });
      } else setMessage({ text: result.error, failed: true });
    } catch {
      setMessage({
        text: "Lost the connection. Reload the page to see whether the trade went through.",
        failed: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Trade {coin.name}</h2>
      <div className="toggle" role="group" aria-label="Buy or sell">
        <button type="button" aria-pressed={side === "buy"} onClick={() => change("buy")}>
          Buy
        </button>
        <button type="button" aria-pressed={side === "sell"} onClick={() => change("sell")}>
          Sell
        </button>
      </div>
      <label className="field">
        Amount in dollars
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={all ? (available / 100).toFixed(2) : text}
          onChange={(event) => {
            setText(event.target.value);
            setAll(false);
          }}
        />
      </label>
      <div className="shares" role="group" aria-label="Share of what you have">
        {[10, 25, 50].map((percent) => (
          <button
            key={percent}
            type="button"
            disabled={available === 0}
            onClick={() => {
              setText((Math.floor((available * percent) / 100) / 100).toFixed(2));
              setAll(false);
            }}
          >
            {percent}%
          </button>
        ))}
        <button type="button" disabled={available === 0} onClick={() => setAll(true)}>
          All
        </button>
      </div>
      <p className="muted">
        {side === "buy"
          ? `${dollars(game.cashCents)} cash available`
          : held
            ? `You own ${quantity(held.quantity)} ${coin.symbol}${price === undefined ? "" : `, worth ${dollars(available)}`}`
            : `You don’t own any ${coin.symbol}`}
      </p>
      <button className="primary" disabled={busy || (side === "sell" && !held)}>
        {side === "buy" ? "Buy" : "Sell"} {coin.symbol}
      </button>
      <p role="status" className={message?.failed ? "error" : undefined} hidden={!message}>
        {message?.text}
      </p>
    </form>
  );
}
