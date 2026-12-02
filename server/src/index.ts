import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import websocket from '@fastify/websocket';
import staticFiles from '@fastify/static';
import { db, httpError, sub } from './valkey.ts';
import { registerSessions, wipeSession, isDemo, wipeDemo } from './session.ts';
import { registerRealtime } from './realtime.ts';
import counter from './demos/counter.ts';
import leaderboard from './demos/leaderboard.ts';
import cache from './demos/cache.ts';
import seats from './demos/seats.ts';
import users from './demos/users.ts';
import chat from './demos/chat.ts';
import geo from './demos/geo.ts';
import connect4 from './demos/connect4.ts';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';
const WEB_DIST = fileURLToPath(new URL('../../web/dist/', import.meta.url));

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' }, trustProxy: true });

// One canonical address: www.<domain> answers with a permanent redirect to the bare domain, same path and query.
// Runs first, so no session cookie is ever set on the www host.
app.addHook('onRequest', async (req, reply) => {
  const host = req.headers.host;
  if (host?.startsWith('www.')) return reply.redirect(`https://${host.slice(4)}${req.url}`, 301);
});

await app.register(cookie);
await app.register(websocket);
registerSessions(app);
await registerRealtime(app);

await app.register(
  async (api) => {
    api.get('/health', async () => {
      const info = await db.info('server');
      return { ok: true, valkey: info.match(/valkey_version:(\S+)/)?.[1] ?? 'unknown' };
    });
    api.delete('/session', async (req) => {
      await wipeSession(req.sid);
      return { ok: true };
    });
    api.delete<{ Params: { demo: string } }>('/session/:demo', async (req) => {
      if (!isDemo(req.params.demo)) throw httpError(404, 'Unknown use case');
      return { removed: await wipeDemo(req.sid, req.params.demo) };
    });
    await api.register(counter, { prefix: '/counter' });
    await api.register(leaderboard, { prefix: '/leaderboard' });
    await api.register(cache, { prefix: '/cache' });
    await api.register(seats, { prefix: '/seats' });
    await api.register(users, { prefix: '/users' });
    await api.register(chat, { prefix: '/chat' });
    await api.register(geo, { prefix: '/geo' });
    await api.register(connect4, { prefix: '/connect4' });
  },
  { prefix: '/api' },
);

// Serve the built front end (single origin: no CORS, no hard-coded URLs).
if (existsSync(WEB_DIST)) {
  await app.register(staticFiles, {
    root: WEB_DIST,
    // Wildcard mode looks files up on each request, so a rebuild is served without a restart.
    wildcard: true,
    cacheControl: false,
    // Hashed assets never change; index.html must always be revalidated so a rebuild is picked up.
    setHeaders: (res, path) =>
      res.header('cache-control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'),
  });
  // Unknown /api and /assets paths are real 404s; anything else is a client-side route.
  app.setNotFoundHandler((req, reply) =>
    /^\/(api|assets)\//.test(req.url)
      ? reply.code(404).send({ message: 'Not found' })
      : reply.header('cache-control', 'no-cache').sendFile('index.html'),
  );
} else {
  app.log.warn(`No front-end build at ${WEB_DIST} — run "npm run build" (or use the Vite dev server).`);
}

app.addHook('onClose', async () => {
  db.disconnect();
  sub.disconnect();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => app.close().then(() => process.exit(0)));
}

await app.listen({ port: PORT, host: HOST });
