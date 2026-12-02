import { Valkey } from 'iovalkey';

export const VALKEY_URL = process.env.VALKEY_URL ?? 'redis://127.0.0.1:6379';

/** Main connection used by every demo. */
export const db = new Valkey(VALKEY_URL, { connectionName: 'in-memory-dev' });

/** Dedicated connection for Pub/Sub (a subscribed connection can't run other commands). */
export const sub = new Valkey(VALKEY_URL, { connectionName: 'in-memory-dev-sub' });

for (const [name, conn] of [['db', db], ['sub', sub]] as const) {
  conn.on('error', (err) => console.error(`[valkey:${name}]`, err.message));
}

/**
 * Every visitor gets their own key namespace: im:s:<sessionId>:<name>.
 * This keeps demos isolated and lets the monitor show each visitor only their own commands.
 */
export const sessionPrefix = (sid: string) => `im:s:${sid}:`;
export const key = (sid: string, name: string) => sessionPrefix(sid) + name;

/** Loads (or replaces) a Lua function library — Valkey Functions, called with FCALL. */
export async function loadFunctions(code: string) {
  await db.call('FUNCTION', 'LOAD', 'REPLACE', code);
}

/** Calls a Valkey Function. Errors raised with server.error_reply('CODE message') become HTTP 409s. */
export async function fcall(name: string, keys: string[], args: (string | number)[] = []) {
  try {
    return await db.call('FCALL', name, keys.length, ...keys, ...args);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const [code, ...rest] = message.split(' ');
    if (/^[A-Z]+$/.test(code) && code !== 'ERR') throw httpError(409, rest.join(' '));
    throw err;
  }
}

/** Error with an HTTP status, picked up by Fastify's error handler. */
export function httpError(statusCode: number, message: string) {
  return Object.assign(new Error(message), { statusCode });
}

/** Turns "pairs" replies ([member, score, member, score, ...]) into objects. */
export function pairs(reply: string[]) {
  const out: { member: string; score: number }[] = [];
  for (let i = 0; i < reply.length; i += 2) out.push({ member: reply[i], score: Number(reply[i + 1]) });
  return out;
}
