import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { VALKEY_URL, sessionPrefix, sub } from './valkey.ts';
import { startMonitor } from './monitor.ts';
import { sidFromCookieHeader } from './session.ts';

/** Open browser sockets, grouped by session. */
const sockets = new Map<string, Set<WebSocket>>();

export function sendTo(sid: string, payload: unknown) {
  const data = JSON.stringify(payload);
  for (const ws of sockets.get(sid) ?? []) if (ws.readyState === ws.OPEN) ws.send(data);
}

const MAX_ARG = 80;
const shorten = (arg: string) => (arg.length > MAX_ARG ? `${arg.slice(0, MAX_ARG)}…` : arg);

/**
 * One MONITOR connection for the whole server. Each command is forwarded only to the
 * visitor whose key prefix appears in its arguments, so people never see each other's data.
 */
function forwardMonitor(app: FastifyInstance) {
  const stop = startMonitor(
    VALKEY_URL,
    (time, args) => {
      if (sockets.size === 0) return;
      for (const sid of sockets.keys()) {
        const prefix = sessionPrefix(sid);
        if (!args.some((a) => a.includes(prefix))) continue;
        sendTo(sid, { type: 'cmd', time, args: args.map((a) => shorten(a.replaceAll(prefix, ''))) });
      }
    },
    (msg) => app.log.warn(msg),
  );
  app.addHook('onClose', async () => stop());
}

/** Chat messages are published to tb:s:<sid>:chat; one pattern subscription fans them out. */
async function startChatRelay() {
  await sub.psubscribe('tb:s:*:chat');
  sub.on('pmessage', (_pattern: string, channel: string, message: string) => {
    const sid = channel.split(':')[2];
    try {
      sendTo(sid, { type: 'chat', ...JSON.parse(message) });
    } catch {
      /* ignore malformed payloads */
    }
  });
}

export async function registerRealtime(app: FastifyInstance) {
  app.get('/ws', { websocket: true }, (socket, req) => {
    const sid = sidFromCookieHeader(req.headers.cookie);
    if (!sid) return socket.close(4401, 'no session');
    const set = sockets.get(sid) ?? new Set();
    set.add(socket);
    sockets.set(sid, set);
    socket.on('close', () => {
      set.delete(socket);
      if (set.size === 0) sockets.delete(sid);
    });
  });
  forwardMonitor(app);
  await startChatRelay();
}
