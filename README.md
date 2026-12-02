# The In-Memory Cookbook

*Recipes and stories.*

> Independent project, not affiliated with or endorsed by the Valkey project or LF Projects, LLC. Valkey and the Valkey logo are trademarks of LF Projects, LLC.

Live at **https://in-memory.dev**.

A site about Valkey, organised in three sections: a **use case library**, **case studies** and **articles**.

The use case library is an interactive showcase of Valkey data structures. Each page is a small, real application (a counter, a leaderboard, an API cache, seat booking with a cart, users and set algebra, a Pub/Sub chat, a nearby search and Connect 4). A live **monitor** shows every command each page sends to Valkey.

Every visitor gets a private key namespace (`im:s:<session>:…`) that is deleted after 24 h of inactivity, so the demos don't interfere with each other.

## Stack

| Part | Tech |
|---|---|
| Database | Valkey 9.1 (Functions, hash field TTL) |
| Server | Node 26 + Fastify 5 + iovalkey, TypeScript run natively by Node (no build step) |
| Front end | React 19 + Vite 8, plain CSS (light/dark), Leaflet + OpenStreetMap |
| Realtime | One WebSocket per browser for the monitor feed and chat |

No API keys are needed: weather comes from Open-Meteo, maps from OpenStreetMap.

```
server/src/
  index.ts        Fastify app: sessions, API routes, static front end
  valkey.ts       connections, key helpers, Functions helpers
  session.ts      per-visitor cookie, namespace and idle cleanup
  realtime.ts     WebSocket hub: monitor forwarding + chat relay
  monitor.ts      raw-socket MONITOR client
  demos/*.ts      one file per use case (also shown in the UI's "Source" tab)
web/src/
  App.tsx         site shell: header, routes, footer
  router.ts       tiny History API router (real URLs; old #/ links redirect)
  site.ts         site name and top-level sections
  pages/          Home, use case library (Library.tsx), case studies, articles
  content/        planned case studies and articles (shown with a status badge)
  components/     header, monitor, diagrams, source viewer, UI primitives
  demos/*.tsx     one page per use case; registry.ts holds titles, explanations, data model
deploy/           systemd user units and the Valkey config
```

## Develop

```bash
npm install
npm run dev:server      # API on :3000 (restarts on change)
npm run dev:web         # Vite on :5173, proxies /api and /ws to :3000
npm run typecheck
```

## Deploy (this VM)

Node and Valkey are installed in `~/.local/opt` (no root needed). Both run as **systemd user services** with lingering enabled, so they start at boot:

- `in-memory-dev-valkey.service`: Valkey on 127.0.0.1:6379 (config `~/.local/share/in-memory-dev/valkey.conf`)
- `in-memory-dev.service`: the app on 0.0.0.0:3000
- `in-memory-dev-tunnel.service`: a Cloudflare Tunnel (`cloudflared` in `~/.local/opt/cloudflared`) that publishes the app at in-memory.dev; `www.in-memory.dev` is redirected to it by the app. The tunnel config and credentials live in `~/.cloudflared/` and are not part of this repository.

Update after a change:

```bash
npm run build && systemctl --user restart in-memory-dev
```

Logs: `journalctl --user -u in-memory-dev -f`
