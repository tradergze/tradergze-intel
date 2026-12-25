# TraderGze without a server

`docs/` is the finished app (one page: `index.html`; `sw.js`, `manifest.json` and `icon.png` make it open like an app and without internet).
`node app-src/build.js` builds it from `tradergze-server.js` (terminal page, paper account, Hyperliquid orders) plus `local.js` (replaces the server), `crowd.js` ("Who's stuck"), `strat.js` + `stratui.js` (Strategies: test, demo, live) and `phone.js` + `phone.css` (one-thumb layout).
Tests: serve `docs/` on port 8902, then `node app-src/tests/t-*.js` (needs Playwright).
