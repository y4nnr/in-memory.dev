import { Fragment, useId } from 'react';
import { cx } from '../lib.ts';

/* ============================================================================
 * Request flow: a small sequence diagram (Browser → Server → Valkey …)
 * ========================================================================== */

export type FlowStep =
  | { from: number; to: number; label: string; reply?: boolean }
  | { self: number; label: string }
  | { note: number; label: string }
  | { section: string };

export type Flow = { actors: string[]; steps: FlowStep[] };

const W = 820;
const PAD_X = 84;
const CHAR = 6.7; // approx. width of one 11px monospace character
const ROW = { msg: 34, self: 40, note: 34, section: 34 };
const LINE = 13; // extra height per additional label line

export function SequenceDiagram({ actors, steps }: Flow) {
  const id = useId().replace(/:/g, '');
  const x = (i: number) => PAD_X + (i * (W - 2 * PAD_X)) / Math.max(1, actors.length - 1);
  const valkey = actors.findIndex((a) => a.startsWith('Valkey'));

  let y = 62;
  const rows = steps.map((s) => {
    const top = y;
    const extra = 'label' in s ? (s.label.split('\n').length - 1) * LINE : 0;
    y += ('section' in s ? ROW.section : 'self' in s ? ROW.self : 'note' in s ? ROW.note : ROW.msg) + extra;
    return top;
  });
  const height = y + 12;
  const clampX = (cx0: number, width: number) => Math.min(W - 6 - width / 2, Math.max(6 + width / 2, cx0));

  return (
    <div className="seq-wrap">
      <svg className="seq" viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Request flow diagram">
        <defs>
          <marker id={`${id}-req`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="seq-head-req" />
          </marker>
          <marker id={`${id}-rep`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="seq-head-rep" />
          </marker>
        </defs>

        {actors.map((a, i) => (
          <g key={a}>
            <line x1={x(i)} x2={x(i)} y1={40} y2={height - 6} className="seq-life" />
            <rect x={x(i) - 66} y={8} width={132} height={30} rx={8} className={cx('seq-actor', i === valkey && 'seq-actor-valkey')} />
            <text x={x(i)} y={27.5} textAnchor="middle" className="seq-actor-text">{a}</text>
          </g>
        ))}

        {steps.map((s, i) => {
          const top = rows[i]!;
          if ('section' in s) {
            const w = s.section.length * 6.4 + 18;
            return (
              <g key={i}>
                <line x1={8} x2={W - 8} y1={top + 17} y2={top + 17} className="seq-section-line" />
                <rect x={8} y={top + 7} width={w} height={20} rx={5} className="seq-section-tag" />
                <text x={8 + w / 2} y={top + 21} textAnchor="middle" className="seq-section-text">{s.section}</text>
              </g>
            );
          }
          if ('note' in s) {
            const w = s.label.length * 6.3 + 20;
            const nx = clampX(x(s.note), w);
            return (
              <g key={i}>
                <rect x={nx - w / 2} y={top + 4} width={w} height={24} rx={6} className="seq-note" />
                <text x={nx} y={top + 20} textAnchor="middle" className="seq-note-text">{s.label}</text>
              </g>
            );
          }
          if ('self' in s) {
            const sx = x(s.self);
            const left = s.self === actors.length - 1; // loop on the left for the last column
            const d = left ? -1 : 1;
            const loop = `M${sx} ${top + 8} h${24 * d} v16 h${-24 * d}`;
            return (
              <g key={i}>
                <path d={loop} className="seq-msg" markerEnd={`url(#${id}-req)`} fill="none" />
                <text x={sx + 32 * d} y={top + 21} textAnchor={left ? 'end' : 'start'} className="seq-label">{s.label}</text>
              </g>
            );
          }
          const x1 = x(s.from);
          const x2 = x(s.to);
          const lines = s.label.split('\n');
          const ay = top + 22 + (lines.length - 1) * LINE; // arrow sits under all label lines
          const w = Math.max(...lines.map((l) => l.length)) * CHAR;
          const tx = clampX((x1 + x2) / 2, w);
          return (
            <g key={i}>
              <line
                x1={x1 + Math.sign(x2 - x1) * 2} x2={x2 - Math.sign(x2 - x1) * 3} y1={ay} y2={ay}
                className={s.reply ? 'seq-reply' : 'seq-msg'}
                markerEnd={`url(#${id}-${s.reply ? 'rep' : 'req'})`}
              />
              <text y={top + 15} textAnchor="middle" className={cx('seq-label', s.reply && 'seq-label-reply')}>
                {lines.map((l, k) => <tspan key={k} x={tx} dy={k ? LINE : 0}>{l}</tspan>)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ============================================================================
 * Key visuals: one drawing per Valkey type
 * ========================================================================== */

export type Shape =
  | { kind: 'string'; value: string; ttl?: number; json?: boolean }
  | { kind: 'zset'; entries: [member: string, score: number][]; scoreLabel?: string }
  | { kind: 'hash'; fields: [field: string, value: string, ttl?: number][] }
  | { kind: 'bitmap'; bits: string; rowLabels?: string[]; cellLabel?: (i: number) => string; on?: 'accent' | 'muted' }
  | { kind: 'set'; members: string[]; highlight?: string[] }
  | { kind: 'list'; items: string[]; pushLabel?: string; popLabel?: string; colors?: string[] }
  | { kind: 'geo'; points: [name: string, lng: number, lat: number][]; center: [number, number]; radiusKm: number; scores?: [string, string][] }
  | { kind: 'channel'; channel: string; publisher: string; subscribers: string[] }
  | { kind: 'functions'; library: string; fns: [name: string, does: string][] }
  | { kind: 'venn'; a: { name: string; members: string[] }; b: { name: string; members: string[] } }
  | { kind: 'replay'; moves: number[] };

export function KeyVisual({ shape }: { shape: Shape }) {
  switch (shape.kind) {
    case 'string': return <StringViz {...shape} />;
    case 'zset': return <ZsetViz {...shape} />;
    case 'hash': return <HashViz {...shape} />;
    case 'bitmap': return <BitmapViz {...shape} />;
    case 'set': return <SetViz {...shape} />;
    case 'list': return <ListViz {...shape} />;
    case 'geo': return <GeoViz {...shape} />;
    case 'channel': return <ChannelViz {...shape} />;
    case 'functions': return <FunctionsViz {...shape} />;
    case 'venn': return <VennViz {...shape} />;
    case 'replay': return <ReplayViz {...shape} />;
  }
}

function StringViz({ value, ttl, json }: { value: string; ttl?: number; json?: boolean }) {
  return (
    <div className="viz-string">
      <div className={cx('viz-string-value', json && 'viz-string-json')}>{value}</div>
      {ttl !== undefined && (
        <div className="viz-ttl">
          <div className="viz-ttl-bar"><span style={{ width: '62%' }} /></div>
          <span className="mono">TTL {Math.round(ttl * 0.62)} s / {ttl} s</span>
        </div>
      )}
      <div className="viz-caption">{json ? 'one value, serialized as JSON' : 'one value · stored as a 64-bit integer when it looks like one'}{ttl !== undefined && ' · deleted by Valkey at 0'}</div>
    </div>
  );
}

function ZsetViz({ entries, scoreLabel = 'score' }: { entries: [string, number][]; scoreLabel?: string }) {
  const sorted = [...entries].sort((a, b) => b[1] - a[1]);
  const max = sorted[0]?.[1] ?? 1;
  return (
    <div className="viz-zset">
      <div className="viz-zset-head"><span>rank</span><span>member</span><span>{scoreLabel} ↓</span></div>
      {sorted.map(([m, s], i) => (
        <div key={m} className="viz-zset-row">
          <span className="mono muted">{i}</span>
          <span className="mono">{m}</span>
          <span className="viz-zset-score">
            <span className="viz-zset-bar" style={{ width: `${(s / max) * 100}%` }} />
            <span className="mono">{s}</span>
          </span>
        </div>
      ))}
      <div className="viz-caption">members are unique · kept sorted by score on every write (skip list)</div>
    </div>
  );
}

function HashViz({ fields }: { fields: [string, string, number?][] }) {
  const hasTtl = fields.some((f) => f[2] !== undefined);
  return (
    <div className="viz-hash">
      <div className={cx('viz-hash-row', 'viz-hash-head', hasTtl && 'with-ttl')}><span>field</span><span>value</span>{hasTtl && <span>field TTL</span>}</div>
      {fields.map(([f, v, ttl]) => (
        <div key={f} className={cx('viz-hash-row', hasTtl && 'with-ttl')}>
          <span className="mono">{f}</span>
          <span className="mono">{v}</span>
          {hasTtl && (
            <span className="viz-ttl">
              <div className="viz-ttl-bar"><span style={{ width: `${((ttl ?? 0) / 120) * 100}%` }} /></div>
              <span className="mono">{ttl} s</span>
            </span>
          )}
        </div>
      ))}
      <div className="viz-caption">{hasTtl ? 'each field has its own expiry (HSETEX / HTTL, Valkey 9)' : 'one key, many field → value pairs · read one field or all'}</div>
    </div>
  );
}

function BitmapViz({ bits, rowLabels, cellLabel, on = 'accent' }: { bits: string; rowLabels?: string[]; cellLabel?: (i: number) => string; on?: 'accent' | 'muted' }) {
  const bytes = bits.match(/.{1,8}/g) ?? [];
  return (
    <div className="viz-bitmap">
      <div className="viz-bitmap-row viz-bitmap-index">
        <span />
        {Array.from({ length: 8 }, (_, i) => <span key={i}>{i}</span>)}
      </div>
      {bytes.map((byte, r) => (
        <div key={r} className="viz-bitmap-row">
          <span className="viz-bitmap-label">byte {r}{rowLabels?.[r] && <> · <b>{rowLabels[r]}</b></>}</span>
          {[...byte].map((b, c) => {
            const i = r * 8 + c;
            return (
              <span key={c} className={cx('viz-bit', b === '1' && `viz-bit-on-${on}`)} title={`bit ${i}`}>
                {b}
                {cellLabel && <small>{cellLabel(i)}</small>}
              </span>
            );
          })}
        </div>
      ))}
      <div className="viz-caption">bit n ↔ seat n · {bits.length} bits = {bits.length / 8} bytes · SETBIT / GETBIT / BITCOUNT</div>
    </div>
  );
}

function SetViz({ members, highlight }: { members: string[]; highlight?: string[] }) {
  return (
    <div className="viz-set">
      <div className="viz-set-bag">
        {members.map((m) => <span key={m} className={cx('viz-pill', highlight?.includes(m) && 'viz-pill-on')}>{m}</span>)}
      </div>
      <div className="viz-caption">unordered · each member at most once · SISMEMBER is O(1)</div>
    </div>
  );
}

function ListViz({ items, pushLabel = 'RPUSH', popLabel = 'RPOP', colors, caption = true }: { items: string[]; pushLabel?: string; popLabel?: string; colors?: string[]; caption?: boolean }) {
  return (
    <div className="viz-list">
      <div className="viz-list-cells">
        <span className="viz-list-end">head</span>
        {items.map((it, i) => (
          <span key={i} className="viz-list-cell">
            <small>{i}</small>
            <span className={cx('mono', colors?.[i] && `viz-list-${colors[i]}`)}>{it}</span>
          </span>
        ))}
        <span className="viz-list-end">tail<br /><code>{pushLabel} · {popLabel}</code></span>
      </div>
      {caption && <div className="viz-caption">ordered by insertion · push and pop at either end are O(1)</div>}
    </div>
  );
}

function haversineKm([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]) {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2;
  return 2 * 6372.797560856 * Math.asin(Math.sqrt(a));
}

function GeoViz({ points, center, radiusKm, scores }: { points: [string, number, number][]; center: [number, number]; radiusKm: number; scores?: [string, string][] }) {
  // Local flat projection around the search centre, in km.
  const kx = 111.32 * Math.cos((center[1] * Math.PI) / 180);
  const ky = 110.57;
  const S = 34; // px per km
  const w = 340;
  const h = 210;
  const px = (lng: number) => w / 2 + (lng - center[0]) * kx * S;
  const py = (lat: number) => h / 2 - (lat - center[1]) * ky * S;
  const shown = points.filter(([, lng, lat]) => Math.abs(px(lng) - w / 2) < w / 2 - 8 && Math.abs(py(lat) - h / 2) < h / 2 - 8);
  const hits = shown
    .map(([n, lng, lat]) => ({ n, lng, lat, d: haversineKm(center, [lng, lat]) }))
    .filter((p) => p.d <= radiusKm)
    .sort((a, b) => a.d - b.d);
  return (
    <div className="viz-geo">
      <svg viewBox={`0 0 ${w} ${h}`} className="viz-geo-map" role="img" aria-label="Radius search">
        <rect x={0} y={0} width={w} height={h} rx={8} className="viz-geo-bg" />
        <circle cx={w / 2} cy={h / 2} r={radiusKm * S} className="viz-geo-radius" />
        {hits.map((p) => (
          <line key={p.n} x1={w / 2} y1={h / 2} x2={px(p.lng)} y2={py(p.lat)} className="viz-geo-ray" />
        ))}
        {shown.map(([n, lng, lat]) => {
          const hit = hits.find((p) => p.n === n);
          return (
            <g key={n}>
              <circle cx={px(lng)} cy={py(lat)} r={5} className={hit ? 'viz-geo-hit' : 'viz-geo-miss'} />
              <text x={px(lng) + 8} y={py(lat) + 4} className="viz-geo-text">{n.split(' · ')[1]}{hit && ` · ${hit.d.toFixed(2)} km`}</text>
            </g>
          );
        })}
        <circle cx={w / 2} cy={h / 2} r={4} className="viz-geo-center" />
        <text x={w / 2} y={h / 2 + 16} textAnchor="middle" className="viz-geo-text viz-geo-you">you</text>
        <text x={w - 8} y={h - 8} textAnchor="end" className="viz-geo-text">BYRADIUS {radiusKm} km · ASC</text>
      </svg>
      {scores && (
        <div className="viz-hash viz-geo-scores">
          <div className="viz-hash-row viz-hash-head"><span>member</span><span>score (52-bit geohash)</span></div>
          {scores.map(([m, s]) => <div key={m} className="viz-hash-row"><span className="mono">{m}</span><span className="mono">{s}</span></div>)}
        </div>
      )}
      <div className="viz-caption">stored as a Sorted Set: longitude and latitude are interleaved into one geohash score, so nearby places have nearby scores</div>
    </div>
  );
}

function ChannelViz({ channel, publisher, subscribers }: { channel: string; publisher: string; subscribers: string[] }) {
  const h = 40 + subscribers.length * 44;
  const cy = h / 2;
  return (
    <div className="viz-channel">
      <svg viewBox={`0 0 400 ${h}`} role="img" aria-label="Pub/Sub fan-out">
        <rect x={6} y={cy - 18} width={100} height={36} rx={8} className="viz-box" />
        <text x={56} y={cy + 4} textAnchor="middle" className="viz-box-text">{publisher}</text>
        <line x1={106} y1={cy} x2={146} y2={cy} className="viz-wire" />
        <text x={126} y={cy - 8} textAnchor="middle" className="viz-wire-text">PUBLISH</text>
        <rect x={148} y={cy - 20} width={104} height={40} rx={20} className="viz-box viz-box-accent" />
        <text x={200} y={cy + 4} textAnchor="middle" className="viz-box-text">#{channel}</text>
        {subscribers.map((s, i) => {
          const sy = 20 + i * 44 + 18;
          return (
            <g key={s} className={cx(s.startsWith('(') && 'viz-missed')}>
              <path d={`M252 ${cy} C 280 ${cy}, 270 ${sy}, 296 ${sy}`} className="viz-wire" fill="none" />
              <rect x={296} y={sy - 16} width={98} height={32} rx={8} className="viz-box" />
              <text x={345} y={sy + 4} textAnchor="middle" className="viz-box-text">{s}</text>
            </g>
          );
        })}
      </svg>
      <div className="viz-caption">push to whoever is subscribed right now · nothing is stored, no history</div>
    </div>
  );
}

function FunctionsViz({ library, fns }: { library: string; fns: [string, string][] }) {
  return (
    <div className="viz-fns">
      <div className="viz-fns-lib"><span className="mono">#!lua name={library}</span></div>
      {fns.map(([n, d]) => (
        <div key={n} className="viz-fns-row"><span className="mono">{n}()</span><span className="muted">{d}</span></div>
      ))}
      <div className="viz-caption">loaded once with FUNCTION LOAD · called with FCALL · runs atomically inside Valkey</div>
    </div>
  );
}

function VennViz({ a, b }: { a: { name: string; members: string[] }; b: { name: string; members: string[] } }) {
  const both = a.members.filter((m) => b.members.includes(m));
  const onlyA = a.members.filter((m) => !both.includes(m));
  const onlyB = b.members.filter((m) => !both.includes(m));
  const col = (items: string[], x: number) =>
    items.map((m, i) => (
      <text key={m} x={x} y={100 + (i - (items.length - 1) / 2) * 17} textAnchor="middle" className="viz-venn-item">{m}</text>
    ));
  return (
    <div className="viz-venn">
      <svg viewBox="0 0 400 200" role="img" aria-label="Venn diagram">
        <circle cx={150} cy={100} r={82} className="viz-venn-a" />
        <circle cx={250} cy={100} r={82} className="viz-venn-b" />
        <text x={110} y={14} textAnchor="middle" className="viz-venn-name">{a.name}</text>
        <text x={290} y={14} textAnchor="middle" className="viz-venn-name">{b.name}</text>
        {col(onlyA, 112)}
        {col(both, 200)}
        {col(onlyB, 288)}
      </svg>
      <div className="viz-venn-legend">
        <span><code>SINTER</code> middle</span>
        <span><code>SUNION</code> everything</span>
        <span><code>SDIFF</code> left part only</span>
      </div>
    </div>
  );
}

function ReplayViz({ moves }: { moves: number[] }) {
  const COLS = 7;
  const ROWS = 6;
  const board: (number | null)[][] = Array.from({ length: COLS }, () => []);
  moves.forEach((c, i) => board[c]!.push(i));
  return (
    <div className="viz-replay">
      <ListViz caption={false} items={moves.map(String)} colors={moves.map((_, i) => (i % 2 ? 'yellow' : 'red'))} />
      <div className="viz-replay-arrow">replay ↓</div>
      <div className="viz-board">
        {Array.from({ length: ROWS }, (_, r) => ROWS - 1 - r).map((row) => (
          <Fragment key={row}>
            {Array.from({ length: COLS }, (_, c) => {
              const move = board[c]![row];
              return (
                <span key={c} className={cx('viz-disc', move != null && (move % 2 ? 'viz-disc-yellow' : 'viz-disc-red'))}>
                  {move != null ? move : ''}
                </span>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className="viz-caption">the number in each disc is its index in the List · column = value</div>
    </div>
  );
}
