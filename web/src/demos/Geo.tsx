import { useEffect, useState } from 'react';
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { api, useLoad } from '../lib.ts';
import { Button, Cmd, Empty, Panel } from '../components/ui.tsx';

type Car = { name: string; lng: number; lat: number };
type Nearby = { name: string; km: number };
type Point = { lat: number; lng: number };

function ClickHandler({ onClick }: { onClick: (p: Point) => void }) {
  useMapEvents({ click: (e) => onClick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export default function Geo() {
  const [data, reload] = useLoad<{ cars: Car[] }>('/geo/cars');
  const cars = data?.cars ?? [];
  const [me, setMe] = useState<Point>({ lat: 48.8606, lng: 2.3476 });
  const [radius, setRadius] = useState(3);
  const [nearby, setNearby] = useState<Nearby[]>([]);
  const [colors] = useState(() => ({ accent: css('--accent') || '#4f46e5', muted: css('--muted') || '#888', warn: css('--warn') || '#d97706' }));

  useEffect(() => {
    api<{ results: Nearby[] }>('GET', `/geo/nearby?lng=${me.lng}&lat=${me.lat}&radius=${radius}`).then((r) => setNearby(r.results)).catch(() => {});
  }, [me, radius, data]);

  const near = new Set(nearby.map((n) => n.name));
  const act = (method: string, path: string, body?: unknown) => api(method, `/geo${path}`, body).then(reload);
  const addCarHere = () => act('POST', '/cars', { name: `Car ${cars.length + 1} · custom`, lng: me.lng, lat: me.lat });

  return (
    <div className="stack">
      <Panel
        title="Click the map to move"
        actions={
          <>
            <Button size="sm" variant="ghost" onClick={() => act('POST', '/cars/seed')}>Load sample cars</Button>
            <Button size="sm" variant="ghost" onClick={addCarHere}>Add car here</Button>
            <Button size="sm" variant="ghost" disabled={!cars.length} onClick={() => act('DELETE', '/cars')}>Clear</Button>
          </>
        }
      >
        <div className="map">
          <MapContainer center={[me.lat, me.lng]} zoom={12} scrollWheelZoom style={{ height: '100%' }}>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <ClickHandler onClick={setMe} />
            <Circle center={me} radius={radius * 1000} pathOptions={{ color: colors.accent, weight: 1, fillOpacity: 0.06 }} />
            <CircleMarker center={me} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: colors.accent, fillOpacity: 1 }}>
              <Tooltip>You</Tooltip>
            </CircleMarker>
            {cars.map((c) => (
              <CircleMarker key={c.name} center={{ lat: c.lat, lng: c.lng }} radius={6} pathOptions={{ color: '#fff', weight: 1.5, fillColor: near.has(c.name) ? colors.warn : colors.muted, fillOpacity: 1 }}>
                <Tooltip>{c.name}</Tooltip>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
        <div className="row gap-md mt">
          <label htmlFor="radius" className="muted">Radius</label>
          <input id="radius" type="range" min={0.5} max={15} step={0.5} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="grow" />
          <span className="mono w-60">{radius} km</span>
        </div>
      </Panel>

      <Panel title={`Cars within ${radius} km (${nearby.length})`}>
        {cars.length === 0 ? (
          <Empty>No cars indexed yet — load the sample (around Paris).</Empty>
        ) : nearby.length === 0 ? (
          <Empty>Nothing in range. Increase the radius or click elsewhere.</Empty>
        ) : (
          <ul className="list">
            {nearby.map((n) => (
              <li key={n.name} className="row between">
                <span>{n.name}</span>
                <span className="row gap-md">
                  <span className="mono">{n.km < 1 ? `${Math.round(n.km * 1000)} m` : `${n.km.toFixed(2)} km`}</span>
                  <Button size="sm" variant="ghost" aria-label={`Remove ${n.name}`} onClick={() => act('DELETE', `/cars/${encodeURIComponent(n.name)}`)}>✕</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="hint">
          <Cmd>GEOSEARCH cars FROMLONLAT {me.lng.toFixed(4)} {me.lat.toFixed(4)} BYRADIUS {radius} km ASC WITHDIST</Cmd>
        </p>
      </Panel>
    </div>
  );
}
