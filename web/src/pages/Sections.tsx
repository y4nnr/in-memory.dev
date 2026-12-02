import { useEffect } from 'react';
import { setTitle } from '../site.ts';

export function NotFound() {
  useEffect(() => {
    setTitle('Page not found');
  }, []);
  return (
    <div className="content">
      <header className="page-head">
        <div className="eyebrow">404</div>
        <h1>This page doesn’t exist</h1>
        <p className="lead">It may have moved while the site is being restructured.</p>
      </header>
      <div className="row gap-sm">
        <a href="/" className="btn btn-primary">Home</a>
        <a href="/use-cases" className="btn btn-default">Use cases</a>
      </div>
    </div>
  );
}
