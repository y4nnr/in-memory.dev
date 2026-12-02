import { useEffect } from 'react';
import { CASE_STUDIES, type CaseStudy } from '../content/plans.ts';
import { SectionLayout, StatusBadge, UnknownEntry } from '../components/SectionLayout.tsx';
import { setTitle } from '../site.ts';

/** Case studies: the index at /case-studies, and one page per study at /case-studies/<id>. */
export default function CaseStudies({ id, version }: { id?: string; version: string | null }) {
  const study = id ? CASE_STUDIES.find((c) => c.id === id) : undefined;
  return (
    <SectionLayout base="/case-studies" label="Case studies" entries={CASE_STUDIES} current={study} version={version}>
      {study ? <StudyPage study={study} /> : id ? <Unknown /> : <StudyIndex />}
    </SectionLayout>
  );
}

function StudyIndex() {
  useEffect(() => {
    setTitle('Case studies');
  }, []);
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">Case studies</div>
        <h1>Complete applications, built on Valkey</h1>
        <p className="lead">
          Where the use case library shows one pattern at a time, a case study puts many of them together in a realistic
          application, with the same live monitor, diagrams and source code.
        </p>
      </header>
      <ul className="result-list">
        {CASE_STUDIES.map((c) => (
          <li key={c.id}>
            <a href={`/case-studies/${c.id}`}>
              <span className="row between gap-md">
                <span className="result-title">{c.title}</span>
                <StatusBadge status={c.status} />
              </span>
              <span className="result-summary">{c.summary}</span>
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}

function StudyPage({ study }: { study: CaseStudy }) {
  useEffect(() => {
    setTitle(study.title, 'Case studies');
  }, [study]);
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">Case study</div>
        <div className="row between gap-md wrap">
          <h1>{study.title}</h1>
          <StatusBadge status={study.status} />
        </div>
        <p className="lead">{study.summary}</p>
      </header>
      <section className="stack">
        <h2 className="section-title">What’s inside</h2>
        <ul className="study-parts">
          {study.parts.map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong>
              <span className="muted">{p.valkey}</span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function Unknown() {
  useEffect(() => {
    setTitle('Case study not found');
  }, []);
  return <UnknownEntry base="/case-studies" what="case study" label="Case studies" />;
}
