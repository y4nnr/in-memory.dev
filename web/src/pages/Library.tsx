import { Fragment, useEffect, useState } from 'react';
import { ALL_TYPES, DEMOS, type Demo } from '../demos/registry.ts';
import { clearMonitor, Monitor } from '../components/Monitor.tsx';
import { Source } from '../components/Source.tsx';
import { KeyVisual, SequenceDiagram } from '../components/Diagrams.tsx';
import { Button, Segmented } from '../components/ui.tsx';
import { api, cx, toast, useMedia, WIDE } from '../lib.ts';
import { setTitle } from '../site.ts';
import { SidebarFoot } from '../components/SectionLayout.tsx';

const GROUPS = [...new Set(DEMOS.map((d) => d.group))];

/**
 * The use case library: demo sidebar, a bar with the Monitor switch, the page, and the live monitor.
 * `id` is the demo in the URL (/use-cases/<id>), or undefined for the index.
 */
export default function Library({ id, query, version }: { id?: string; query: URLSearchParams; version: string | null }) {
  const demo = id ? DEMOS.find((d) => d.id === id) : undefined;
  // Wide screens: the monitor is always docked. Narrower ones: it opens over the page from a button in the bar.
  const wide = useMedia(WIDE);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  async function resetAll() {
    if (!confirm('Delete your data in every use case?')) return;
    await api('DELETE', '/session');
    clearMonitor();
    setResetKey((k) => k + 1);
    toast('Your data was deleted');
  }

  async function resetDemo(d: Demo) {
    const { removed } = await api<{ removed: number }>('DELETE', `/session/${d.id}`);
    setResetKey((k) => k + 1);
    toast(removed ? `${d.title} data deleted` : `${d.title} had no data to delete`);
  }

  return (
    <div className={cx('library', wide && 'with-monitor')}>
      <nav className="sidebar" aria-label="Use cases">
        <a href="/use-cases" className={cx('nav-item nav-all', !id && 'active')}>All use cases</a>
        {GROUPS.map((g) => (
          <div key={g} className="nav-group">
            <div className="nav-label">{g}</div>
            <div className="nav-items">
              {DEMOS.filter((d) => d.group === g).map((d) => (
                <a key={d.id} href={`/use-cases/${d.id}`} className={cx('nav-item', d.id === id && 'active')}>{d.title}</a>
              ))}
            </div>
          </div>
        ))}
        <SidebarFoot version={version}>
          <button className="link" onClick={resetAll} title="Delete your data in every use case">Reset all my data</button>
        </SidebarFoot>
      </nav>

      <div className="library-bar">
        <div className="crumbs">
          <a href="/use-cases" className={demo ? 'muted' : undefined}>{demo ? 'Use cases' : <strong>Use cases</strong>}</a>
          {demo && <><span className="crumb-sep">/</span><span className="muted">{demo.group}</span><span className="crumb-sep">/</span><strong>{demo.title}</strong></>}
        </div>
        <div className="row gap-md">
          {demo && (
            <Button size="sm" variant="ghost" onClick={() => resetDemo(demo)} title={`Delete your ${demo.title} data and start this use case over`}>
              Reset this use case
            </Button>
          )}
          {!wide && (
            <Button size="sm" variant="ghost" onClick={() => setOverlayOpen((o) => !o)} aria-pressed={overlayOpen}>
              {overlayOpen ? 'Hide monitor' : 'Monitor'}
            </Button>
          )}
        </div>
      </div>

      <main className="main">
        {demo ? <DemoPage key={`${demo.id}-${resetKey}`} demo={demo} /> : id ? <UnknownDemo /> : <LibraryIndex type={query.get('type')} />}
      </main>

      {wide ? <Monitor /> : overlayOpen && <Monitor onClose={() => setOverlayOpen(false)} />}
    </div>
  );
}

function LibraryIndex({ type }: { type: string | null }) {
  useEffect(() => {
    setTitle('Use cases');
  }, []);
  const active = type && ALL_TYPES.includes(type) ? type : null;
  const shown = active ? DEMOS.filter((d) => d.types.includes(active)) : [];
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">Use case library</div>
        <h1>What can you build with Valkey?</h1>
        <p className="lead">
          Small, real applications, each backed by a different Valkey data structure. Play with them and watch the exact
          commands stream into the monitor. Your data is private to your browser and cleaned up after 24 hours of inactivity.
        </p>
      </header>
      <div className="row gap-xs wrap filter-row">
        {ALL_TYPES.map((t) => (
          <a
            key={t}
            href={active === t ? '/use-cases' : `/use-cases?type=${encodeURIComponent(t)}`}
            className={cx('chip', active === t && 'active')}
            aria-pressed={active === t}
          >
            {t}
          </a>
        ))}
      </div>
      {active ? (
        <ul className="result-list" aria-label={`Use cases with ${active}`}>
          {shown.map((d) => (
            <li key={d.id}>
              <a href={`/use-cases/${d.id}`}>
                <span className="result-title">{d.title}</span>
                <span className="result-summary">{d.summary}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="page-hint">Pick a topic above, or a use case from the list on the left.</p>
      )}
    </article>
  );
}

function UnknownDemo() {
  useEffect(() => {
    setTitle('Use case not found');
  }, []);
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">Use case library</div>
        <h1>This use case doesn’t exist</h1>
        <p className="lead"><a href="/use-cases" className="text-link">See all use cases</a></p>
      </header>
    </article>
  );
}

function DemoPage({ demo }: { demo: Demo }) {
  const [tab, setTab] = useState<'demo' | 'source'>('demo');
  const { Component } = demo;
  useEffect(() => {
    setTitle(demo.title, 'Use cases');
  }, [demo]);
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">{demo.group}</div>
        <h1>{demo.title}</h1>
        <p className="lead">{demo.summary}</p>
        <div className="row between wrap gap-md">
          <div className="row gap-xs wrap">
            {demo.types.map((t) => <a key={t} href={`/use-cases?type=${encodeURIComponent(t)}`} className="tag tag-accent" title={`All use cases with ${t}`}>{t}</a>)}
            {demo.commands.map((c) => <span key={c} className="tag mono">{c}</span>)}
          </div>
          <Segmented value={tab} onChange={setTab} options={[{ value: 'demo', label: 'Demo' }, { value: 'source', label: 'Source' }]} />
        </div>
      </header>
      {tab === 'demo' ? (
        <div className="stack">
          <Component />
          <HowItsBuilt demo={demo} />
        </div>
      ) : (
        <Source name={demo.source} />
      )}
    </article>
  );
}

function HowItsBuilt({ demo }: { demo: Demo }) {
  return (
    <section className="panel how">
      <h3>How it’s built</h3>
      <ol className="steps">
        {demo.steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>

      <h4>Request flow</h4>
      <p className="how-sub">What happens for one typical action. Solid arrows are requests, dashed arrows are replies.</p>
      <SequenceDiagram {...demo.flow} />

      <h4>Data model</h4>
      <p className="how-sub">Every key this demo uses, drawn with sample data.</p>
      <div className="model-cards">
        {demo.model.map((m) => (
          <figure key={m.key} className={cx('model-card', m.shape.kind === 'geo' && 'model-card-wide')}>
            <figcaption>
              <code className="model-key">{m.key}</code>
              <span className="tag tag-accent">{m.type}</span>
            </figcaption>
            <KeyVisual shape={m.shape} />
            <p className="model-why">{m.why}</p>
          </figure>
        ))}
      </div>

      {demo.figures?.map((f) => (
        <Fragment key={f.title}>
          <h4>{f.title}</h4>
          <figure className="model-card model-figure">
            <KeyVisual shape={f.shape} />
            <p className="model-why">{f.caption}</p>
          </figure>
        </Fragment>
      ))}

      <p className="hint">Real keys are prefixed with your private namespace <code>im:s:&lt;session&gt;:</code>. The full server code is in the Source tab.</p>
    </section>
  );
}
