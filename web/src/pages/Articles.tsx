import { useEffect } from 'react';
import { ARTICLES, type ArticlePlan } from '../content/plans.ts';
import { SectionLayout, StatusBadge, UnknownEntry } from '../components/SectionLayout.tsx';
import { setTitle } from '../site.ts';

/** Articles: the index at /articles, and one page per article at /articles/<id>. */
export default function Articles({ id, version }: { id?: string; version: string | null }) {
  const article = id ? ARTICLES.find((a) => a.id === id) : undefined;
  return (
    <SectionLayout base="/articles" label="Articles" entries={ARTICLES} current={article} version={version}>
      {article ? <ArticlePage article={article} /> : id ? <Unknown /> : <ArticleIndex />}
    </SectionLayout>
  );
}

function ArticleIndex() {
  useEffect(() => {
    setTitle('Articles');
  }, []);
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">Articles</div>
        <h1>Explainers and deep dives</h1>
        <p className="lead">Longer reads on how Valkey works and how to use it well, with live examples embedded in the text.</p>
      </header>
      <ul className="result-list">
        {ARTICLES.map((a) => (
          <li key={a.id}>
            <a href={`/articles/${a.id}`}>
              <span className="row between gap-md">
                <span className="result-title">{a.title}</span>
                <StatusBadge status={a.status} />
              </span>
              <span className="result-summary">{a.summary}</span>
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}

function ArticlePage({ article }: { article: ArticlePlan }) {
  useEffect(() => {
    setTitle(article.title, 'Articles');
  }, [article]);
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">Article</div>
        <div className="row between gap-md wrap">
          <h1>{article.title}</h1>
          <StatusBadge status={article.status} />
        </div>
        <p className="lead">{article.summary}</p>
        <div className="row gap-xs wrap">{article.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
      </header>
      {article.status !== 'live' && <p className="page-hint">This article is not written yet.</p>}
    </article>
  );
}

function Unknown() {
  useEffect(() => {
    setTitle('Article not found');
  }, []);
  return <UnknownEntry base="/articles" what="article" label="Articles" />;
}
