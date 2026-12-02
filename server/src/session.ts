import { randomBytes } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { db, sessionPrefix } from './valkey.ts';

declare module 'fastify' {
  interface FastifyRequest {
    sid: string;
  }
}

export const COOKIE = 'im_sid';
const SID_RE = /^[A-Za-z0-9_-]{16}$/;
const IDLE_MS = 24 * 3600 * 1000; // a visitor's data is removed after 24h of inactivity
const SESSIONS = 'im:sessions'; // sorted set: sessionId -> last seen (ms)

const lastTouch = new Map<string, number>();

export function parseSid(raw: string | undefined) {
  return raw && SID_RE.test(raw) ? raw : undefined;
}

export function sidFromCookieHeader(header: string | undefined) {
  const match = header?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return parseSid(match?.[1]);
}

/** Records activity at most once a minute per session. */
function touch(sid: string) {
  const now = Date.now();
  if (now - (lastTouch.get(sid) ?? 0) < 60_000) return;
  lastTouch.set(sid, now);
  db.zadd(SESSIONS, now, sid).catch(() => {});
}

/** Deletes every key matching a glob pattern (SCAN + UNLINK, never KEYS). Returns how many were deleted. */
async function unlinkMatching(pattern: string) {
  let cursor = '0';
  let removed = 0;
  do {
    const [next, keys] = await db.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
    if (keys.length) removed += await db.unlink(...keys);
    cursor = next;
  } while (cursor !== '0');
  return removed;
}

/** Deletes all keys of one session. */
export async function wipeSession(sid: string) {
  await unlinkMatching(`${sessionPrefix(sid)}*`);
}

/**
 * The keys each use case writes, relative to the session prefix. A name with `*` is a pattern, found with SCAN;
 * a plain name is deleted directly. Keep in sync with the key names in ./demos.
 */
const DEMO_KEYS: Record<string, string[]> = {
  counter: ['counter'],
  leaderboard: ['leaderboard'],
  cache: ['cache:*'],
  seats: ['seats:selected', 'seats:sold', 'cart'],
  users: ['user:*', 'users:*'],
  chat: [], // Pub/Sub only: nothing is stored
  geo: ['cars'],
  connect4: ['connect4:*'],
};

export const isDemo = (id: string) => Object.hasOwn(DEMO_KEYS, id);

/** Deletes one use case's keys in one session. Returns how many keys were deleted. */
export async function wipeDemo(sid: string, demo: string) {
  const prefix = sessionPrefix(sid);
  const names = DEMO_KEYS[demo] ?? [];
  const plain = names.filter((n) => !n.includes('*')).map((n) => prefix + n);
  let removed = plain.length ? await db.unlink(...plain) : 0;
  for (const n of names.filter((n) => n.includes('*'))) removed += await unlinkMatching(prefix + n);
  return removed;
}

async function sweepIdleSessions() {
  const idle = await db.zrangebyscore(SESSIONS, '-inf', Date.now() - IDLE_MS);
  for (const sid of idle) {
    await wipeSession(sid);
    await db.zrem(SESSIONS, sid);
    lastTouch.delete(sid);
  }
}

export function registerSessions(app: FastifyInstance) {
  app.decorateRequest('sid', '');
  app.addHook('onRequest', async (req: FastifyRequest, reply) => {
    let sid = parseSid(req.cookies[COOKIE]);
    if (!sid) {
      sid = randomBytes(12).toString('base64url');
      reply.setCookie(COOKIE, sid, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 3600 });
    }
    req.sid = sid;
    touch(sid);
  });

  const timer = setInterval(() => sweepIdleSessions().catch((e) => app.log.error(e)), 10 * 60_000);
  app.addHook('onClose', async () => clearInterval(timer));
}
