// Geospatial — GEOADD indexes points, GEOSEARCH finds the ones within a radius, nearest first.
// A geo index is a Sorted Set underneath, so ZRANGE / ZREM work on it too.
import type { FastifyInstance } from 'fastify';
import { db, key } from '../valkey.ts';

const SAMPLE: [name: string, lng: number, lat: number][] = [
  ['Car 1 · Louvre', 2.3376, 48.8606],
  ['Car 2 · Opéra', 2.3317, 48.8719],
  ['Car 3 · Montparnasse', 2.3212, 48.8421],
  ['Car 4 · Bastille', 2.3691, 48.8532],
  ['Car 5 · Montmartre', 2.3431, 48.8867],
  ['Car 6 · Eiffel Tower', 2.2945, 48.8584],
  ['Car 7 · La Défense', 2.2384, 48.8919],
  ['Car 8 · Bercy', 2.3829, 48.8386],
  ['Car 9 · Vincennes', 2.4392, 48.8473],
  ['Car 10 · Orly', 2.3652, 48.7262],
];

const lngLat = {
  lng: { type: 'number', minimum: -180, maximum: 180 },
  lat: { type: 'number', minimum: -85, maximum: 85 },
};

export default async function geo(app: FastifyInstance) {
  const carsKey = (sid: string) => key(sid, 'cars');

  // Every car with its coordinates.
  app.get('/cars', async (req) => {
    const names = await db.zrange(carsKey(req.sid), 0, -1);
    if (names.length === 0) return { cars: [] };
    const positions = await db.geopos(carsKey(req.sid), ...names);
    return {
      cars: names.map((name, i) => ({ name, lng: Number(positions[i]?.[0]), lat: Number(positions[i]?.[1]) })),
    };
  });

  app.post('/cars', {
    schema: { body: { type: 'object', required: ['name', 'lng', 'lat'], properties: { name: { type: 'string', minLength: 1, maxLength: 40 }, ...lngLat } } },
  }, async (req) => {
    const { name, lng, lat } = req.body as { name: string; lng: number; lat: number };
    return { added: await db.geoadd(carsKey(req.sid), lng, lat, name) };
  });

  app.post('/cars/seed', async (req) => {
    return { added: await db.geoadd(carsKey(req.sid), ...SAMPLE.flatMap(([n, lng, lat]) => [lng, lat, n])) };
  });

  app.delete('/cars/:name', async (req) => {
    const { name } = req.params as { name: string };
    return { removed: await db.zrem(carsKey(req.sid), name) };
  });

  app.delete('/cars', async (req) => ({ removed: await db.del(carsKey(req.sid)) }));

  // Cars within <radius> km of a point, nearest first, with distance.
  app.get('/nearby', {
    schema: {
      querystring: { type: 'object', required: ['lng', 'lat'], properties: { ...lngLat, radius: { type: 'number', minimum: 0.1, maximum: 100 } } },
    },
  }, async (req) => {
    const { lng, lat, radius = 3 } = req.query as { lng: number; lat: number; radius?: number };
    const reply = (await db.geosearch(carsKey(req.sid), 'FROMLONLAT', lng, lat, 'BYRADIUS', radius, 'km', 'ASC', 'WITHDIST')) as [string, string][];
    return { results: reply.map(([name, dist]) => ({ name, km: Number(dist) })) };
  });
}
