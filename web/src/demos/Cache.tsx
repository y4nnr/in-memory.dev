import { useEffect, useState } from 'react';
import { api, cx, useLoad, useTick } from '../lib.ts';
import { Button, Cmd, Panel } from '../components/ui.tsx';

type CityList = { ttlSeconds: number; cities: { city: string; ttl: number }[] };
type Weather = { temperature: number; humidity: number; wind: number; code: number; fetchedAt: number };
type Result = { city: string; source: 'cache' | 'api'; ms: number; ttl: number; data: Weather; roundTrip: number };

const CONDITIONS: [number, string][] = [
  [0, 'Clear sky'], [3, 'Partly cloudy'], [48, 'Fog'], [57, 'Drizzle'], [67, 'Rain'], [77, 'Snow'], [82, 'Rain showers'], [86, 'Snow showers'], [99, 'Thunderstorm'],
];
const condition = (code: number) => CONDITIONS.find(([max]) => code <= max)?.[1] ?? '—';

export default function Cache() {
  const [list, reloadList] = useLoad<CityList>('/cache');
  const [city, setCity] = useState('Paris');
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  // Local countdown: expiry timestamps from the TTLs the server returned.
  const [expiries, setExpiries] = useState<Record<string, number>>({});
  const now = useTick(500);

  useEffect(() => {
    if (!list) return;
    const fromServer = Object.fromEntries(list.cities.filter((c) => c.ttl > 0).map((c) => [c.city, Date.now() + c.ttl * 1000]));
    setExpiries((prev) => ({ ...fromServer, ...prev }));
  }, [list]);
  const ttlOf = (c: string) => Math.max(0, Math.ceil(((expiries[c] ?? 0) - now) / 1000));

  async function fetchWeather(bypass: boolean) {
    setBusy(true);
    const started = performance.now();
    try {
      const r = await api<Omit<Result, 'city' | 'roundTrip'>>('GET', `/cache/${encodeURIComponent(city)}${bypass ? '?bypass=true' : ''}`);
      const full = { ...r, city, roundTrip: performance.now() - started };
      setResult(full);
      setHistory((h) => [full, ...h].slice(0, 6));
      setExpiries((e) => ({ ...e, [city]: Date.now() + r.ttl * 1000 }));
    } finally {
      setBusy(false);
    }
  }

  async function evict() {
    await api('DELETE', `/cache/${encodeURIComponent(city)}`);
    setExpiries((e) => ({ ...e, [city]: 0 }));
    reloadList();
  }

  return (
    <div className="stack">
      <Panel title="Pick a city">
        <div className="chips">
          {(list?.cities ?? []).map(({ city: c }) => {
            const ttl = ttlOf(c);
            return (
              <button key={c} className={cx('chip', c === city && 'active')} onClick={() => setCity(c)}>
                {c}
                {ttl > 0 && <span className="chip-badge" title="Seconds before the cached entry expires">{ttl}s</span>}
              </button>
            );
          })}
        </div>
        <div className="row gap-sm wrap mt">
          <Button variant="primary" onClick={() => fetchWeather(false)} disabled={busy}>Get weather</Button>
          <Button onClick={() => fetchWeather(true)} disabled={busy}>Bypass cache</Button>
          <Button variant="ghost" onClick={evict} disabled={ttlOf(city) === 0}>Evict</Button>
        </div>
        <p className="hint">
          <Cmd>GET cache:weather:{city}</Cmd> first; on a miss, call the Open-Meteo API then <Cmd>SET … EX {list?.ttlSeconds ?? 60}</Cmd>. The key deletes itself when the TTL runs out.
        </p>
      </Panel>

      {result && (
        <Panel>
          <div className="weather">
            <div>
              <div className="muted">{result.city}</div>
              <div className="weather-temp">{Math.round(result.data.temperature)}°C</div>
              <div>{condition(result.data.code)}</div>
            </div>
            <dl className="kv">
              <dt>Humidity</dt><dd>{result.data.humidity}%</dd>
              <dt>Wind</dt><dd>{result.data.wind} km/h</dd>
              <dt>Fetched</dt><dd>{new Date(result.data.fetchedAt).toLocaleTimeString()}</dd>
            </dl>
            <div className={cx('source-badge', result.source)}>
              <strong>{result.source === 'cache' ? 'Cache hit' : 'API call'}</strong>
              <span className="mono">{result.ms < 1 ? result.ms.toFixed(2) : Math.round(result.ms)} ms</span>
              <small className="muted">server side</small>
            </div>
          </div>
        </Panel>
      )}

      {history.length > 0 && (
        <Panel title="Recent requests">
          <table className="table">
            <thead><tr><th>City</th><th>Source</th><th className="num">Server</th><th className="num">Round trip</th></tr></thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i}>
                  <td>{h.city}</td>
                  <td><span className={cx('tag', h.source === 'cache' ? 'tag-ok' : 'tag-warn')}>{h.source}</span></td>
                  <td className="num mono">{h.ms.toFixed(2)} ms</td>
                  <td className="num mono">{Math.round(h.roundTrip)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
