// Counter — the String type with atomic INCRBY / DECRBY.
import type { FastifyInstance } from 'fastify';
import { db, key } from '../valkey.ts';

const byBody = { body: { type: 'object', properties: { by: { type: 'integer', minimum: 1, maximum: 1000 } } } };
const setBody = {
  body: { type: 'object', required: ['value'], properties: { value: { type: 'integer' } } },
};

export default async function counter(app: FastifyInstance) {
  const counterKey = (sid: string) => key(sid, 'counter');

  // A missing key reads as 0.
  app.get('/', async (req) => ({ value: Number(await db.get(counterKey(req.sid))) || 0 }));

  // INCRBY / DECRBY are atomic: no read-modify-write race, even with thousands of clients.
  app.post('/incr', { schema: byBody }, async (req) => {
    const { by = 1 } = req.body as { by?: number };
    return { value: await db.incrby(counterKey(req.sid), by) };
  });

  app.post('/decr', { schema: byBody }, async (req) => {
    const { by = 1 } = req.body as { by?: number };
    return { value: await db.decrby(counterKey(req.sid), by) };
  });

  app.put('/', { schema: setBody }, async (req) => {
    const { value } = req.body as { value: number };
    await db.set(counterKey(req.sid), value);
    return { value };
  });

  app.delete('/', async (req) => {
    await db.del(counterKey(req.sid));
    return { value: 0 };
  });
}
