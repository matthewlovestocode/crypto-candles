# Crypto Candles

Live candlestick charts for popular cryptocurrencies. Built with Next.js, TypeScript and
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
3. Approve the free web service.

Free services go to sleep when nobody is using them, so the first visit after a quiet spell can
take about a minute.

## Change the coins

Edit `COINS` in `lib/markets.ts`. Any coin with a USD market on Coinbase works.
