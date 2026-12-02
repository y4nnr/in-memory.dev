import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

/* ---------- HTTP ---------- */

/** An API refusal; already shown to the user as a toast. */
export class ApiError extends Error {}

// Callers don't need to catch ApiErrors: the toast is the handling.
addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof ApiError) e.preventDefault();
});

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = (data as { message?: string }).message ?? res.statusText;
    toast(message, 'error');
    throw new ApiError(message);
  }
  return data as T;
}

/** Loads data on mount and exposes a reload function. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const reload = useCallback(() => api<T>('GET', path).then(setData).catch(() => {}), [path]);
  useEffect(() => {
    reload();
  }, [reload]);
  return [data, reload, setData] as const;
}

/* ---------- Toasts ---------- */

type Toast = { id: number; text: string; kind: 'error' | 'info' };
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
let toastId = 0;

export function toast(text: string, kind: Toast['kind'] = 'info') {
  const id = ++toastId;
  toasts = [...toasts, { id, text, kind }];
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    toastListeners.forEach((l) => l());
  }, 3500);
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => (toastListeners.add(l), () => toastListeners.delete(l)),
    () => toasts,
  );
}

/* ---------- Realtime (one WebSocket: monitor + chat) ---------- */

export type ServerEvent =
  | { type: 'cmd'; time: number; args: string[] }
  | { type: 'chat'; id: string; from: string; text: string; at: number };

const eventListeners = new Set<(e: ServerEvent) => void>();
const statusListeners = new Set<() => void>();
let connected = false;
let socket: WebSocket | null = null;

function setConnected(value: boolean) {
  connected = value;
  statusListeners.forEach((l) => l());
}

export function connectRealtime() {
  if (socket) return;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  socket = new WebSocket(url);
  socket.onopen = () => setConnected(true);
  socket.onmessage = (msg) => {
    const event = JSON.parse(msg.data) as ServerEvent;
    eventListeners.forEach((l) => l(event));
  };
  socket.onclose = () => {
    socket = null;
    setConnected(false);
    setTimeout(connectRealtime, 2000);
  };
}

/** Subscribes outside React (e.g. a store that must outlive a component). Returns the unsubscribe function. */
export function onServerEvent(handler: (e: ServerEvent) => void) {
  eventListeners.add(handler);
  return () => void eventListeners.delete(handler);
}

export function useServerEvents(handler: (e: ServerEvent) => void) {
  useEffect(() => onServerEvent(handler), [handler]);
}

export function useRealtimeStatus() {
  return useSyncExternalStore(
    (l) => (statusListeners.add(l), () => statusListeners.delete(l)),
    () => connected,
  );
}

/* ---------- Misc ---------- */

/** Re-renders every `ms` milliseconds (for countdowns). */
export function useTick(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

/* ---------- Theme ---------- */

export type ThemePref = 'light' | 'dark' | 'system';
const THEME_KEY = 'im-theme';
const systemDark = matchMedia('(prefers-color-scheme: dark)');

function readThemePref(): ThemePref {
  const v = localStorage.getItem(THEME_KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

/** The user's theme choice, saved in localStorage. "system" follows the OS setting, live. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(readThemePref);
  useEffect(() => {
    applyTheme(pref);
    if (pref === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
    if (pref !== 'system') return;
    const onChange = () => applyTheme('system');
    systemDark.addEventListener('change', onChange);
    return () => systemDark.removeEventListener('change', onChange);
  }, [pref]);
  return [pref, setPref] as const;
}

/* ---------- Media queries ---------- */

/** Whether a CSS media query matches, live. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => matchMedia(query).matches,
  );
}

/** Wide enough to dock the monitor as a column (keep in sync with the 1200px breakpoint in styles.css). */
export const WIDE = '(min-width: 1201px)';
