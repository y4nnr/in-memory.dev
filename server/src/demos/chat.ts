// Chat — Pub/Sub: PUBLISH fans a message out to every subscriber, instantly, and keeps nothing.
// The server holds one PSUBSCRIBE on tb:s:*:chat and relays messages to browsers over WebSocket
// (see realtime.ts).
import type { FastifyInstance } from 'fastify';
import { db, key } from '../valkey.ts';

export default async function chat(app: FastifyInstance) {
  app.post('/', {
    schema: {
      body: {
        type: 'object',
        required: ['from', 'text'],
        properties: {
          from: { type: 'string', minLength: 1, maxLength: 24 },
          text: { type: 'string', minLength: 1, maxLength: 500 },
        },
      },
    },
  }, async (req) => {
    const { from, text } = req.body as { from: string; text: string };
    const message = JSON.stringify({ id: crypto.randomUUID(), from, text, at: Date.now() });
    // PUBLISH returns how many subscribers received the message.
    const receivers = await db.publish(key(req.sid, 'chat'), message);
    return { receivers };
  });
}
