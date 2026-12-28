"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { searchCoins } from "@/lib/search";
import type { Coin } from "@/lib/markets";

interface Props {
  /** Null while the list is still loading. */
  coins: Coin[] | null;
  failed: boolean;
  onRetry: () => void;
  selected: Coin;
  onSelect: (coin: Coin) => void;
}

export default function CoinPicker({ coins, failed, onRetry, selected, onSelect }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const matches = searchCoins(coins ?? [], query);
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active, query]);

  function toggle() {
    if (!open && failed) onRetry();
    setQuery("");
    setActive(0);
    setOpen(!open);
  }

  function choose(coin: Coin) {
    onSelect(coin);
    setOpen(false);
    button.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    // Enter can also mean "accept this text" while composing with an input method.
    if (event.nativeEvent.isComposing) return;
    const lastIndex = matches.length - 1;
    if (event.key === "ArrowDown") setActive(active >= lastIndex ? 0 : active + 1);
    else if (event.key === "ArrowUp") setActive(active <= 0 ? Math.max(lastIndex, 0) : active - 1);
    else if (event.key === "Enter") {
      if (matches[active]) choose(matches[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
      button.current?.focus();
    } else return;
    event.preventDefault();
  }

  return (
    <div
      className="picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <span className="muted" id={`${id}-label`}>
        Coin
      </span>
      <button
        ref={button}
        type="button"
        id={`${id}-button`}
        className="dropdown"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-button`}
        // Keeps focus in the search box, so clicking here again closes the list.
        onMouseDown={(event) => event.preventDefault()}
        onClick={toggle}
      >
        {selected.name} ({selected.symbol})
      </button>

      {open && (
        <div className="popover" role="dialog" aria-label="Choose a coin">
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-label="Search coins"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={`${id}-list`}
            aria-activedescendant={matches[active] ? optionId(active) : undefined}
            placeholder="Search by name or symbol"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label="Coins"
            onMouseDown={(event) => event.preventDefault()}
          >
            {matches.map((coin, index) => (
              <li
                key={coin.symbol}
                id={optionId(index)}
                role="option"
                aria-selected={coin.symbol === selected.symbol}
                className={index === active ? "active" : undefined}
                onClick={() => choose(coin)}
              >
                <span>{coin.name}</span>
                <span className="muted">{coin.symbol}</span>
              </li>
            ))}
          </ul>
          <p className="muted" role="status">
            {coins
              ? matches.length === 0
                ? "No coins match. Only coins that trade in USD on Coinbase are listed."
                : query.trim()
                  ? `${matches.length} of ${coins.length} coins`
                  : `${coins.length} coins, most traded first`
              : failed
                ? "Couldn’t load the coin list. Close and reopen this to try again."
                : "Loading coins…"}
          </p>
        </div>
      )}
    </div>
  );
}
