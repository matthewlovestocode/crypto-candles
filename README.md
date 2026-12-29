# Crypto Candles

Live candlestick charts for every cryptocurrency that trades in US dollars on Coinbase, with search. Built with Next.js, TypeScript and
[Lightweight Charts](https://github.com/tradingview/lightweight-charts), using Coinbase's public
market data. No API key or database is needed.

## Run it locally

Needs Node 22 or later.

    npm install
    npm run dev

Then open http://localhost:3000.

## Deploy to Render

1. Push this folder to a GitHub repository.
2. In Render, choose **New > Blueprint** and pick the repository. Render reads `render.yaml`.
3. Approve the static site.

The site is plain static files, so it is free to host and never goes to sleep. Each visitor's
browser gets prices straight from Coinbase.

## Live prices

Chart history is loaded once, then every trade arrives over Coinbase's public WebSocket feed. If the
feed drops, the app reconnects and reloads prices every 15 seconds in the meantime.

## Coins

The coin list is loaded from Coinbase on each visit, so new listings appear on their own. The most
traded coins come first.
