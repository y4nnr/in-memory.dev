// API cache — cache-aside: read Valkey first, call the slow API only on a miss, store with a TTL.
import type { FastifyInstance } from 'fastify';
import { db, httpError, key } from '../valkey.ts';

const TTL_SECONDS = 60;

export const CITIES: Record<string, { lat: number; lon: number }> = {
  Paris: { lat: 48.8566, lon: 2.3522 },
  'New York': { lat: 40.7128, lon: -74.006 },
  Tokyo: { lat: 35.6762, lon: 139.6503 },
  Sydney: { lat: -33.8688, lon: 151.2093 },
  'São Paulo': { lat: -23.5505, lon: -46.6333 },
  Nairobi: { lat: -1.2921, lon: 36.8219 },
  Reykjavík: { lat: 64.1466, lon: -21.9426 },
  Mumbai: { lat: 19.076, lon: 72.8777 },
};

async function fetchWeather(city: string) {
  const { lat, lon } = CITIES[city];
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code';
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw httpError(502, `Weather API answered ${res.status}`);
  const body = (await res.json()) as { current: Record<string, number> };
  return {
    temperature: body.current.temperature_2m,
    humidity: body.current.relative_humidity_2m,
    wind: body.current.wind_speed_10m,
    code: body.current.weather_code,
    fetchedAt: Date.now(),
  };
}

export default async function cache(app: FastifyInstance) {
  const cacheKey = (sid: string, city: string) => key(sid, `cache:weather:${city}`);
  const checkCity = (city: string) => {
    if (!(city in CITIES)) throw httpError(404, 'Unknown city');
  };

  // Cache state of every city: TTL is -2 when the key doesn't exist.
  app.get('/', async (req) => {
    const names = Object.keys(CITIES);
    const pipeline = db.pipeline();
    for (const city of names) pipeline.ttl(cacheKey(req.sid, city));
    const results = (await pipeline.exec()) ?? [];
    return { ttlSeconds: TTL_SECONDS, cities: names.map((city, i) => ({ city, ttl: Number(results[i]?.[1]) })) };
  });

  app.get('/:city', async (req) => {
    const { city } = req.params as { city: string };
    const { bypass } = req.query as { bypass?: string };
    checkCity(city);
    const k = cacheKey(req.sid, city);
    const started = performance.now();

    if (bypass !== 'true') {
      const cached = await db.get(k);
      if (cached) {
        return { source: 'cache', ms: performance.now() - started, ttl: await db.ttl(k), data: JSON.parse(cached) };
      }
    }

    const data = await fetchWeather(city);
    await db.set(k, JSON.stringify(data), 'EX', TTL_SECONDS); // expires on its own
    return { source: 'api', ms: performance.now() - started, ttl: TTL_SECONDS, data };
  });

  app.delete('/:city', async (req) => {
    const { city } = req.params as { city: string };
    checkCity(city);
    return { deleted: await db.del(cacheKey(req.sid, city)) };
  });
}
