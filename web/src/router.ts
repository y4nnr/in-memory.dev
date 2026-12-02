import { useSyncExternalStore } from 'react';

/*
 * A tiny History API router: real URLs (/use-cases/counter), no dependency.
 * Every same-origin <a href> is intercepted, so plain links navigate without a page reload.
 * The server answers any unknown path with index.html, so deep links and reloads work.
 */

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function navigate(to: string, { replace = false } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', to);
  notify();
}

addEventListener('popstate', notify);

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || !a.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.preventDefault();
  const to = url.pathname + url.search + url.hash;
  if (to !== location.pathname + location.search + location.hash) navigate(to);
});

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

/** The current location, re-rendering on every navigation. */
export function useLocation() {
  const href = useSyncExternalStore(subscribe, () => location.pathname + location.search);
  const url = new URL(href, location.origin);
  return { path: url.pathname.replace(/\/+$/, '') || '/', query: url.searchParams };
}

/** Old hash links (#/counter) from v1 → real URLs. Call once before the first render. */
export function redirectLegacyHash(resolve: (hashPath: string) => string) {
  if (location.hash.startsWith('#/')) navigate(resolve(location.hash.slice(2)), { replace: true });
}
