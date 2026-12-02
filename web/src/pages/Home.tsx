import { useEffect } from 'react';
import { DEMOS } from '../demos/registry.ts';
import { ARTICLES, CASE_STUDIES } from '../content/plans.ts';
import { SECTIONS, setTitle } from '../site.ts';

export default function Home() {
  useEffect(() => {
    setTitle('A hands-on cookbook');
  }, []);

  const counts: Record<string, string> = {
    '/use-cases': `${DEMOS.length} interactive demos`,
    '/case-studies': `${CASE_STUDIES.length} in the works`,
    '/articles': `${ARTICLES.length} planned`,
  };

  return (
    // Same frame as every other page (sidebar column, bar, text column), with the sidebar and bar left empty,
    // so the home page content starts exactly where section pages start.
    <div className="library">
      <div className="sidebar sidebar-blank" aria-hidden />
      <div className="library-bar crumbs-only bar-blank" aria-hidden />
      <main className="main">
      <article className="page">
        <header className="page-head">
          <div className="eyebrow">A hands-on cookbook</div>
          <h1>Real patterns for Valkey, ready to run</h1>
          <p className="lead">
            Short recipes for everyday patterns, complete apps told as stories, and articles that go deeper. Every
            example runs on Valkey.
          </p>
        </header>

        <section className="section-cards">
          {SECTIONS.map((s) => (
            <a key={s.path} href={s.path} className="section-card">
              <h2>{s.title}</h2>
              <p>{s.blurb}</p>
              <span className="section-meta">{counts[s.path]} →</span>
            </a>
          ))}
        </section>
        </article>
      </main>
    </div>
  );
}
