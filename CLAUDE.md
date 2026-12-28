# Crypto Candles

- **Dropdowns:** never leave the browser's built-in arrow on a `<select>`; it sits hard against the
  right edge. Use the shared `select` style in `app/globals.css` (`appearance: none`, our own
  chevron 14px from the edge, and enough right padding that text never runs under it). When setting
  a select's background, use `background-color`: the `background` shorthand removes the chevron.
- **Static site:** the app is exported to `out/` and hosted as a free Render static site. Don't add
  API routes or other server-only features; the browser calls Coinbase directly.
