# Mr. Anderson

- **Branding:** Mr. Anderson is a Black and Asian man in a sleek agent look: dark suit, sunglasses,
  black and green. He is an original character (`components/Portrait.tsx`), and falling candlesticks
  are his backdrop. Keep out film names, logos, actor likenesses and falling-code imagery.
- **Dropdowns:** never show the browser's built-in arrow on a dropdown; it sits hard against the
  right edge. Give the `<button>` or `<select>` the shared `dropdown` class in `app/globals.css`
  (our own chevron 14px from the edge, with enough right padding that text never runs under it).
  When setting its background, use `background-color`: the `background` shorthand removes the
  chevron.
- **Prices and money:** the server decides every trade price (`lib/server/games.ts`). Never accept a
  price, quantity or balance from the browser. Money rules live in `lib/rules.ts`.
- **Live updates:** every change to a game goes through `change()` in `lib/server/games.ts`, which
  tells everyone who has it open (`lib/server/rooms.ts`). Rooms live in memory, so the game must run
  as a single server process.
- **Life ladder:** levels, homes, things and their prices live in `lib/life.ts`, as multiples of the
  starting money.
- **Storage:** SQLite through Node's built-in `node:sqlite`, in `data/` (or `DATA_DIR`). To change
  the tables, add a step to the end of `MIGRATIONS` in `lib/server/db.ts`; never edit an old step.
- **Abuse limits:** signup and sign-in limits rely on a `cf-connecting-ip` header from Render's
  network, which its docs don't promise. After the first deploy, check that it arrives and that a
  visitor can't fake it. Without it there is no limit, and the server logs a warning.
- **Moderators:** the `MODERATORS` setting lists nicknames that can block players site-wide. Create
  the player before adding its name; a listed name can't be registered.
- **Stopping:** open game streams would hold up a restart, so `instrumentation.ts` ends them when the
  server is told to stop. Anything else that keeps a request open needs the same.
- **Deploying:** `render.yaml` describes the game's server and disk, which don't exist yet. `main`
  still auto-deploys to the old free static site (`crypto-candles`), so turn that off before merging.
