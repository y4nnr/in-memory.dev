// Users & sets — one Hash per user, Sets as indexes, and set algebra between them.
import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { db, httpError, key } from '../valkey.ts';

export const REGIONS = ['europe', 'americas', 'asia', 'africa', 'oceania'] as const;

const SAMPLE = [
  { username: 'ada', name: 'Ada Lovelace', region: 'europe', premium: true },
  { username: 'grace', name: 'Grace Hopper', region: 'americas', premium: true },
  { username: 'alan', name: 'Alan Turing', region: 'europe', premium: false },
  { username: 'katherine', name: 'Katherine Johnson', region: 'americas', premium: false },
  { username: 'tu', name: 'Tu Youyou', region: 'asia', premium: true },
  { username: 'wangari', name: 'Wangari Maathai', region: 'africa', premium: false },
];

type NewUser = { username: string; name: string; region: string; premium: boolean };

const userBody = {
  body: {
    type: 'object',
    required: ['username', 'name', 'region', 'premium'],
    properties: {
      username: { type: 'string', pattern: '^[a-z0-9_]{2,20}$' },
      name: { type: 'string', minLength: 1, maxLength: 60 },
      region: { type: 'string', enum: REGIONS },
      premium: { type: 'boolean' },
    },
  },
};

export default async function users(app: FastifyInstance) {
  const k = (sid: string, name: string) => key(sid, name);
  /** The sets the UI can combine. Only these names are accepted, never raw keys. */
  const setKey = (sid: string, set: string) => {
    if (set === 'all' || set === 'premium' || set === 'online') return k(sid, `users:${set}`);
    if ((REGIONS as readonly string[]).includes(set)) return k(sid, `users:region:${set}`);
    throw httpError(400, `Unknown set ${set}`);
  };

  async function createUser(sid: string, user: NewUser) {
    // SADD returns 0 when the member already exists: a cheap uniqueness check.
    if ((await db.sadd(k(sid, 'users:usernames'), user.username)) === 0) throw httpError(409, 'Username already taken');
    const id = randomBytes(4).toString('hex');
    const tx = db.multi(); // MULTI/EXEC: all or nothing
    tx.hset(k(sid, `user:${id}`), { ...user, premium: user.premium ? '1' : '0', createdAt: Date.now() });
    tx.sadd(k(sid, 'users:all'), id);
    tx.sadd(k(sid, `users:region:${user.region}`), id);
    if (user.premium) tx.sadd(k(sid, 'users:premium'), id);
    await tx.exec();
    return id;
  }

  app.get('/', async (req) => {
    const sid = req.sid;
    const ids = await db.smembers(k(sid, 'users:all'));
    if (ids.length === 0) return { users: [] };
    const pipeline = db.pipeline(); // one round trip for N users
    for (const id of ids) pipeline.hgetall(k(sid, `user:${id}`));
    pipeline.smismember(k(sid, 'users:online'), ...ids);
    const results = (await pipeline.exec()) ?? [];
    const online = results.at(-1)?.[1] as number[];
    const list = ids.map((id, i) => {
      const h = results[i][1] as Record<string, string>;
      return { id, username: h.username, name: h.name, region: h.region, premium: h.premium === '1', online: online[i] === 1, createdAt: Number(h.createdAt) };
    });
    return { users: list.sort((a, b) => a.createdAt - b.createdAt) };
  });

  app.post('/', { schema: userBody }, async (req) => ({ id: await createUser(req.sid, req.body as NewUser) }));

  app.post('/seed', async (req) => {
    let created = 0;
    for (const user of SAMPLE) {
      const taken = await db.sismember(k(req.sid, 'users:usernames'), user.username);
      if (!taken) {
        await createUser(req.sid, user);
        created++;
      }
    }
    return { created };
  });

  app.put('/:id/online', {
    schema: { body: { type: 'object', required: ['online'], properties: { online: { type: 'boolean' } } } },
  }, async (req) => {
    const { id } = req.params as { id: string };
    const { online } = req.body as { online: boolean };
    const onlineKey = k(req.sid, 'users:online');
    if (!(await db.sismember(k(req.sid, 'users:all'), id))) throw httpError(404, 'User not found');
    if (online) await db.sadd(onlineKey, id);
    else await db.srem(onlineKey, id);
    return { online };
  });

  app.delete('/:id', async (req) => {
    const { id } = req.params as { id: string };
    const sid = req.sid;
    const [username, region] = await db.hmget(k(sid, `user:${id}`), 'username', 'region');
    if (!username) throw httpError(404, 'User not found');
    const tx = db.multi();
    tx.del(k(sid, `user:${id}`));
    tx.srem(k(sid, 'users:usernames'), username);
    for (const set of ['all', 'premium', 'online']) tx.srem(k(sid, `users:${set}`), id);
    tx.srem(k(sid, `users:region:${region}`), id);
    await tx.exec();
    return { ok: true };
  });

  // Set algebra runs inside Valkey: SINTER (A and B), SUNION (A or B), SDIFF (A but not B).
  app.get('/sets', async (req) => {
    const { a = 'online', op = 'inter', b = 'premium' } = req.query as { a?: string; op?: string; b?: string };
    const keys = [setKey(req.sid, a), setKey(req.sid, b)];
    const ids =
      op === 'inter' ? await db.sinter(keys) : op === 'union' ? await db.sunion(keys) : op === 'diff' ? await db.sdiff(keys) : null;
    if (!ids) throw httpError(400, `Unknown operation ${op}`);
    return { ids };
  });

  app.delete('/', async (req) => {
    const sid = req.sid;
    const ids = await db.smembers(k(sid, 'users:all'));
    const keys = [
      ...ids.map((id) => k(sid, `user:${id}`)),
      ...['all', 'premium', 'online', 'usernames'].map((s) => k(sid, `users:${s}`)),
      ...REGIONS.map((r) => k(sid, `users:region:${r}`)),
    ];
    await db.unlink(...keys);
    return { ok: true };
  });
}
