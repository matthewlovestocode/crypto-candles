# Crypto Candles

- **Dropdowns:** never show the browser's built-in arrow on a dropdown; it sits hard against the
  right edge. Give the `<button>` or `<select>` the shared `dropdown` class in `app/globals.css`
  (our own chevron 14px from the edge, with enough right padding that text never runs under it).
  When setting its background, use `background-color`: the `background` shorthand removes the
  chevron.
- **Static site:** the app is exported to `out/` and hosted as a free Render static site. Don't add
  API routes or other server-only features; the browser calls Coinbase directly.
