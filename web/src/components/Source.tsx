import { type ReactNode, useMemo } from 'react';

// The real server code of each demo, bundled at build time — it can never drift from what runs.
const sources = import.meta.glob('../../../server/src/demos/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export function sourceOf(name: string) {
  return sources[`../../../server/src/demos/${name}.ts`] ?? '';
}

const KEYWORDS = new Set(
  'import export from default async await function const let return if else for of in while throw try catch finally new type as typeof true false null undefined local then end'.split(' '),
);
const TOKEN = /(\/\/[^\n]*|--[^\n]*|`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b\d[\d_.]*\b|\b[A-Za-z_$][\w$]*\b)/g;

/** Minimal syntax highlighting: comments, strings, numbers, keywords and Valkey commands. */
function highlight(code: string) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of code.matchAll(TOKEN)) {
    const t = m[0];
    const i = m.index ?? 0;
    if (i > last) out.push(code.slice(last, i));
    const cls =
      t.startsWith('//') || (t.startsWith('--') && /--\s/.test(t.slice(0, 3)))
        ? 'tk-comment'
        : /^[`'"]/.test(t)
          ? 'tk-string'
          : /^\d/.test(t)
            ? 'tk-number'
            : KEYWORDS.has(t)
              ? 'tk-keyword'
              : /^db$|^tx$|^conn$|^pipeline$/.test(t)
                ? 'tk-db'
                : null;
    out.push(cls ? <span key={i} className={cls}>{t}</span> : t);
    last = i + t.length;
  }
  out.push(code.slice(last));
  return out;
}

export function Source({ name }: { name: string }) {
  const code = sourceOf(name);
  const nodes = useMemo(() => highlight(code), [code]);
  return (
    <div className="source">
      <div className="source-head muted">server/src/demos/{name}.ts</div>
      <pre>
        <code>{nodes}</code>
      </pre>
    </div>
  );
}
