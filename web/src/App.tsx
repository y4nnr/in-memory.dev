import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEMOS } from './demos/registry.ts';
import { SiteHeader } from './components/SiteHeader.tsx';
import Home from './pages/Home.tsx';
import Library from './pages/Library.tsx';
import CaseStudies from './pages/CaseStudies.tsx';
import Articles from './pages/Articles.tsx';
import { NotFound } from './pages/Sections.tsx';
import { api, connectRealtime, cx, useToasts } from './lib.ts';
import { redirectLegacyHash, useLocation } from './router.ts';
import { SITE_NAME, TAGLINE } from './site.ts';

// v1 links looked like /#/counter.
redirectLegacyHash((id) => (DEMOS.some((d) => d.id === id) ? `/use-cases/${id}` : '/'));

export default function App() {
  const { path, query } = useLocation();
  const [version, setVersion] = useState<string | null>(null);
  const toasts = useToasts();
  const topRef = useRef<HTMLDivElement>(null);

  // The pinned top area (menu + disclaimer) wraps on narrow screens: publish its real height so the
  // sticky sidebar, library bar and monitor sit right below it.
  useLayoutEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--site-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    // The first request sets the session cookie; the WebSocket needs it.
    api<{ valkey: string }>('GET', '/health')
      .then((h) => setVersion(h.valkey))
      .finally(connectRealtime);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  const [, section, id] = path.split('/');
  const inLibrary = section === 'use-cases';
  const inStudies = section === 'case-studies';
  const inArticles = section === 'articles';
  const inSection = path === '/' || inLibrary || inStudies || inArticles;
  const short = path.split('/').length <= 3;

  let page;
  if (path === '/') page = <Home />;
  else if (inLibrary && short) page = <Library id={id} query={query} version={version} />;
  else if (inStudies && short) page = <CaseStudies id={id} version={version} />;
  else if (inArticles && short) page = <Articles id={id} version={version} />;
  else page = <NotFound />;

  return (
    <div className={cx('site', inSection && 'site-app')}>
      <div className="site-top" ref={topRef}>
        <SiteHeader path={path} />
        <p className="disclaimer">
          <span className="disclaimer-long">Independent project, not affiliated with or endorsed by the</span>
          <span className="disclaimer-short">Independent project, not affiliated with the</span>{' '}
          {/* The trademark policy allows the official, unmodified logo only as a link to the project's homepage. */}
          <a href="https://valkey.io" target="_blank" rel="noopener noreferrer" className="disclaimer-logo" title="Valkey homepage (opens in a new tab)">
            <img src="/valkey/valkey-logo-on-light.svg" alt="Valkey" className="only-light" width={44} height={15} />
            <img src="/valkey/valkey-logo-on-dark.svg" alt="Valkey" className="only-dark" width={44} height={15} />
          </a>{' '}
          project.
        </p>
      </div>
      {page}
      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>{SITE_NAME} · {TAGLINE}{version && <> · running on Valkey {version}</>}</span>
          <span>
            <a href="https://valkey.io" target="_blank" rel="noopener noreferrer">valkey.io</a>
            {' · '}
            <a href="https://valkey.io/commands/" target="_blank" rel="noopener noreferrer">Command reference</a>
          </span>
        </div>
      </footer>
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={cx('toast', t.kind)}>{t.text}</div>)}
      </div>
    </div>
  );
}
