# Mr. Anderson

A trading simulation game. You play Mr. Anderson, who sleeps on a friend's couch and trades
fictional money at real, live crypto prices from Coinbase's public market data. No API key is
needed. Built with Next.js, TypeScript, SQLite and
[Lightweight Charts](https://github.com/tradingview/lightweight-charts).

## Run it locally

Needs Node 24 or later.

    npm install
    npm run dev

Then open http://localhost:3000. Saved games are kept in `data/`. Set `DATA_DIR` to keep them
somewhere else.

## How it works

- **Players** have a nickname and a recovery code, which signs them in on another device.
- **Saves:** each player has three slots, and a game is saved after every trade.
- **Trades** happen on the server against Coinbase's current offers, best price first. Big
  orders in quiet coins get a worse price, as on a real exchange.
- **Lobby:** the start screen lists games being played and a leaderboard ranked by percent gain.
  Anyone can watch any game live.
- **Chat:** every game has one. Anyone can read it, and players can post. The person playing can
  delete messages and mute people. Links and offensive words are refused.
- **Moderators** can block a player from the whole site. List their nicknames, separated by
  commas, in the `MODERATORS` setting after creating those players.
- **Backups:** in production, the database is copied to `backups/` in the data folder once a day,
  and the last three copies are kept.
- **Levels** come from a game's total: the portfolio plus everything ever cashed out. They never
  drop. Each one unlocks a home and a thing to buy.
- **Cashing out** turns trading cash into spending money for homes and things. It can't go back.
- **Live prices** arrive in the browser over Coinbase's WebSocket feed. If it drops, the page
  reconnects by itself.
- **Coins:** every coin that trades in US dollars on Coinbase, most traded first.
