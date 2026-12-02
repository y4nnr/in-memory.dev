import type { ReactNode } from 'react';
import { STATUS_LABEL, type Status } from '../content/plans.ts';
import { cx } from '../lib.ts';

/** Sidebar groups, in this order; a group with no entry is hidden. */
const STATUS_ORDER: Status[] = ['live', 'in-design', 'planned'];

export function StatusBadge({ status }: { status: Status }) {
  return <span className={cx('status', `status-${status}`)}>{STATUS_LABEL[status]}</span>;
}

export type NavLink = { href: string; title: string; active?: boolean };
export type NavGroup = { label: string; items: NavLink[] };

/**
 * The frame every page shares (home, case studies, articles; the use case library builds the same one plus its
 * monitor): a sidebar, a breadcrumb bar and the page, so content always starts at the same place.
 */
export function SidebarLayout({ label, top, groups, crumbs, version, children }: {
  /** Accessible name of the sidebar. */
  label: string;
  /** The first link, above the groups ("All …" or "Home"). */
  top: NavLink;
  groups: NavGroup[];
  crumbs: ReactNode;
  version: string | null;
  children: ReactNode;
}) {
  return (
    <div className="library">
      <nav className="sidebar" aria-label={label}>
        <a href={top.href} className={cx('nav-item nav-all', top.active && 'active')}>{top.title}</a>
        {groups.map((g) => (
          <div key={g.label} className="nav-group">
            <div className="nav-label">{g.label}</div>
            <div className="nav-items">
              {g.items.map((i) => (
                <a key={i.href} href={i.href} className={cx('nav-item', i.active && 'active')}>{i.title}</a>
              ))}
            </div>
          </div>
        ))}
        <SidebarFoot version={version} />
      </nav>

      <div className="library-bar crumbs-only">
        <div className="crumbs">{crumbs}</div>
      </div>

      <main className="main">{children}</main>
    </div>
  );
}

/** Bottom of the sidebar: Valkey version, plus optional extra lines. */
export function SidebarFoot({ version, children }: { version: string | null; children?: ReactNode }) {
  return (
    <div className="sidebar-foot">
      <div className="row gap-sm muted">
        <span className={version ? 'dot dot-live' : 'dot'} />
        {version ? `Valkey ${version}` : 'Connecting…'}
      </div>
      {children}
    </div>
  );
}

type Entry = { id: string; title: string; status: Status };

/** A content section (case studies, articles): entries grouped by status in the sidebar. */
export function SectionLayout({ base, label, entries, current, version, children }: {
  /** The section's path, such as /articles. */
  base: string;
  /** The section's name, such as Articles. */
  label: string;
  entries: Entry[];
  /** The entry in the URL, or undefined on the section index or for an unknown id. */
  current?: Entry;
  version: string | null;
  children: ReactNode;
}) {
  const groups = STATUS_ORDER.filter((s) => entries.some((e) => e.status === s)).map((s) => ({
    label: STATUS_LABEL[s],
    items: entries.filter((e) => e.status === s).map((e) => ({ href: `${base}/${e.id}`, title: e.title, active: e.id === current?.id })),
  }));
  const crumbs = (
    <>
      <a href={base} className={current ? 'muted' : undefined}>{current ? label : <strong>{label}</strong>}</a>
      {current && <><span className="crumb-sep">/</span><strong>{current.title}</strong></>}
    </>
  );
  return (
    <SidebarLayout label={label} top={{ href: base, title: `All ${label.toLowerCase()}`, active: !current }} groups={groups} crumbs={crumbs} version={version}>
      {children}
    </SidebarLayout>
  );
}

/** The page shown for an id that matches no entry. */
export function UnknownEntry({ base, what, label }: { base: string; what: string; label: string }) {
  return (
    <article className="page">
      <header className="page-head">
        <div className="eyebrow">{label}</div>
        <h1>This {what} doesn’t exist</h1>
        <p className="lead"><a href={base} className="text-link">See all {label.toLowerCase()}</a></p>
      </header>
    </article>
  );
}
