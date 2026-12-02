// Seats & cart — a Bitmap for seat state, a Hash for the cart with per-item expiry,
// and Valkey Functions so the rules run atomically inside the server.
import type { FastifyInstance } from 'fastify';
import { db, fcall, key, loadFunctions } from '../valkey.ts';

export const SEAT_COUNT = 32; // 4 rows of 8
export const MAX_SEATS = 4; // selected + in cart
export const PRICE = 12;
export const HOLD_SECONDS = 120; // each cart line expires on its own

const FUNCTIONS = `#!lua name=toolbox_seats

-- KEYS: selected bitmap, sold bitmap, cart hash | ARGV: seat, max seats
server.register_function('seat_toggle', function(keys, args)
  local seat = tonumber(args[1])
  if server.call('GETBIT', keys[2], seat) == 1 then
    return server.error_reply('SOLD This seat is already sold')
  end
  if server.call('HEXISTS', keys[3], 'seat:' .. seat) == 1 then
    return server.error_reply('INCART This seat is already in your cart')
  end
  if server.call('GETBIT', keys[1], seat) == 1 then
    server.call('SETBIT', keys[1], seat, 0)
    return 0
  end
  local held = server.call('BITCOUNT', keys[1]) + server.call('HLEN', keys[3])
  if held >= tonumber(args[2]) then
    return server.error_reply('LIMIT You can hold at most ' .. args[2] .. ' seats')
  end
  server.call('SETBIT', keys[1], seat, 1)
  return 1
end)

-- Moves selected seats into the cart. HSETEX gives each field its own TTL.
-- KEYS: selected bitmap, cart hash | ARGV: seat count, price, ttl seconds
server.register_function('cart_add', function(keys, args)
  local added = 0
  for seat = 0, tonumber(args[1]) - 1 do
    if server.call('GETBIT', keys[1], seat) == 1 then
      server.call('HSETEX', keys[2], 'EX', args[3], 'FIELDS', 1, 'seat:' .. seat, args[2])
      added = added + 1
    end
  end
  server.call('DEL', keys[1])
  return added
end)

-- Marks every seat in the cart as sold and empties the cart.
-- KEYS: cart hash, sold bitmap
server.register_function('cart_checkout', function(keys)
  local fields = server.call('HKEYS', keys[1])
  for _, field in ipairs(fields) do
    server.call('SETBIT', keys[2], tonumber(string.sub(field, 6)), 1)
  end
  server.call('DEL', keys[1])
  return #fields
end)
`;

/** Bit i of a Valkey bitmap is the i-th bit counting from the most significant bit of byte 0. */
function bitsOf(buf: Buffer | null) {
  return Array.from({ length: SEAT_COUNT }, (_, i) => (buf && buf[i >> 3] ? (buf[i >> 3] >> (7 - (i & 7))) & 1 : 0));
}

export default async function seats(app: FastifyInstance) {
  await loadFunctions(FUNCTIONS);
  const keys = (sid: string) => ({
    selected: key(sid, 'seats:selected'),
    sold: key(sid, 'seats:sold'),
    cart: key(sid, 'cart'),
  });

  app.get('/', async (req) => {
    const k = keys(req.sid);
    const [selected, sold, cart] = await Promise.all([db.getBuffer(k.selected), db.getBuffer(k.sold), db.hgetall(k.cart)]);
    const fields = Object.keys(cart);
    // HTTL returns the remaining time to live of each field.
    const ttls = fields.length ? ((await db.call('HTTL', k.cart, 'FIELDS', fields.length, ...fields)) as number[]) : [];
    return {
      seatCount: SEAT_COUNT,
      maxSeats: MAX_SEATS,
      price: PRICE,
      selected: bitsOf(selected),
      sold: bitsOf(sold),
      cart: fields
        .map((f, i) => ({ seat: Number(f.slice(5)), price: Number(cart[f]), ttl: ttls[i] }))
        .sort((a, b) => a.seat - b.seat),
    };
  });

  app.post('/:seat/toggle', {
    schema: { params: { type: 'object', properties: { seat: { type: 'integer', minimum: 0, maximum: SEAT_COUNT - 1 } } } },
  }, async (req) => {
    const { seat } = req.params as { seat: number };
    const k = keys(req.sid);
    return { selected: (await fcall('seat_toggle', [k.selected, k.sold, k.cart], [seat, MAX_SEATS])) === 1 };
  });

  app.delete('/selection', async (req) => ({ cleared: await db.del(keys(req.sid).selected) }));

  app.post('/cart', async (req) => {
    const k = keys(req.sid);
    return { added: await fcall('cart_add', [k.selected, k.cart], [SEAT_COUNT, PRICE, HOLD_SECONDS]) };
  });

  app.delete('/cart/:seat', async (req) => {
    const { seat } = req.params as { seat: string };
    return { removed: await db.hdel(keys(req.sid).cart, `seat:${seat}`) };
  });

  app.delete('/cart', async (req) => ({ cleared: await db.del(keys(req.sid).cart) }));

  app.post('/checkout', async (req) => {
    const k = keys(req.sid);
    return { sold: await fcall('cart_checkout', [k.cart, k.sold]) };
  });

  app.delete('/', async (req) => {
    const k = keys(req.sid);
    await db.del(k.selected, k.sold, k.cart);
    return { ok: true };
  });
}
