import { useEffect, useRef, useSyncExternalStore } from 'react';
import { onServerEvent, useRealtimeStatus } from '../lib.ts';
import { Button } from './ui.tsx';

type Line = { id: number; time: number; args: string[] };
const MAX_LINES = 300;
let lineId = 0;

/*
 * The history lives in this module, not in the component, so hiding the monitor only hides the view:
 * commands keep being recorded while it is closed, and the history survives.
 */
type MonitorState = { lines: Line[] };
let state: MonitorState = { lines: [] };
const subscribers = new Set<() => void>();

function update(next: MonitorState) {
  state = next;
  subscribers.forEach((s) => s());
}

onServerEvent((e) => {
  if (e.type !== 'cmd') return;
  update({ lines: [...state.lines, { id: ++lineId, time: e.time, args: e.args }].slice(-MAX_LINES) });
});

/** Empties the history (Clear button, and "Reset my data"). */
export function clearMonitor() {
  update({ lines: [] });
}

function useMonitorState() {
  return useSyncExternalStore(
    (cb) => {
      subscribers.add(cb);
      return () => void subscribers.delete(cb);
    },
    () => state,
  );
}

const fmt = (t: number) => {
  const d = new Date(t);
  return `${d.toLocaleTimeString('en-GB', { hour12: false })}.${String(d.getMilliseconds()).padStart(3, '0')}`;
};

export function Monitor({ onClose }: { onClose?: () => void }) {
  const { lines } = useMonitorState();
  const listRef = useRef<HTMLDivElement>(null);
  const connected = useRealtimeStatus();

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <aside className="monitor">
      <header className="monitor-head">
        <div>
          <div className="row gap-sm">
            <span className={connected ? 'dot dot-live' : 'dot'} />
            <strong>Monitor</strong>
          </div>
          <small className="muted">Live MONITOR feed · your keys only</small>
        </div>
        <div className="row gap-xs">
          <Button size="sm" variant="ghost" onClick={clearMonitor}>Clear</Button>
          {onClose && <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close monitor">✕</Button>}
        </div>
      </header>
      <div className="monitor-lines" ref={listRef}>
        {lines.length === 0 && <p className="muted monitor-empty">Interact with a demo — every command it sends to Valkey shows up here.</p>}
        {lines.map((l) => (
          <div key={l.id} className="monitor-line">
            <span className="monitor-time">{fmt(l.time)}</span>
            <span className="monitor-cmd">{l.args[0]?.toUpperCase()}</span> <span className="monitor-args">{l.args.slice(1).join(' ')}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
