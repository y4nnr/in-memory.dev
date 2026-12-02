// Leaderboard — a Sorted Set keeps members ordered by score at all times.
import type { FastifyInstance } from 'fastify';
import { db, key, pairs } from '../valkey.ts';

const member = { type: 'string', minLength: 1, maxLength: 32 };
const SAMPLE = { ada: 1820, linus: 1560, grace: 2140, alan: 990, margaret: 1730, ken: 1215 };

export default async function leaderboard(app: FastifyInstance) {
  const boardKey = (sid: string) => key(sid, 'leaderboard');

  // Highest score first, with scores. Rank = index + 1.
  app.get('/', async (req) => {
    const reply = await db.zrevrange(boardKey(req.sid), 0, -1, 'WITHSCORES');
    return { entries: pairs(reply) };
  });

  // ZADD inserts or updates: a member exists only once in the set.
  app.post('/', {
    schema: { body: { type: 'object', required: ['member', 'score'], properties: { member, score: { type: 'number' } } } },
  }, async (req) => {
    const { member, score } = req.body as { member: string; score: number };
    await db.zadd(boardKey(req.sid), score, member);
    return { ok: true };
  });

  // ZINCRBY adjusts a score atomically and returns the new value.
  app.post('/:member/incr', {
    schema: { body: { type: 'object', required: ['by'], properties: { by: { type: 'number' } } } },
  }, async (req) => {
    const { member } = req.params as { member: string };
    const { by } = req.body as { by: number };
    return { score: Number(await db.zincrby(boardKey(req.sid), by, member)) };
  });

  app.delete('/:member', async (req) => {
    const { member } = req.params as { member: string };
    return { removed: await db.zrem(boardKey(req.sid), member) };
  });

  // One ZADD call can add many members at once.
  app.post('/seed', async (req) => {
    const args = Object.entries(SAMPLE).flatMap(([m, s]) => [s, m]);
    await db.zadd(boardKey(req.sid), ...args);
    return { ok: true };
  });

  app.delete('/', async (req) => {
    await db.del(boardKey(req.sid));
    return { ok: true };
  });
}
