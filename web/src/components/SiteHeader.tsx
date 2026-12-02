import { type CSSProperties, type JSX, useEffect, useRef, useState } from 'react';
import { ACCENTS, useAccent } from '../accent.ts';
import { cx, type ThemePref, useTheme } from '../lib.ts';
import { SECTIONS, SITE_NAME, TAGLINE } from '../site.ts';

export function SiteHeader({ path }: { path: string }) {
  return (
    <header className="site-header">
      <a href="/" className="brand" title="Home">
        <img src="/favicon.svg" alt="" width={32} height={32} />
        <span className="brand-text">
          <span className="brand-name">{SITE_NAME}</span>
          <span className="brand-tagline">{TAGLINE}</span>
        </span>
      </a>

      <nav className="site-nav" aria-label="Sections">
        {SECTIONS.map((s) => {
          const active = path === s.path || path.startsWith(`${s.path}/`);
          return (
            <a key={s.path} href={s.path} className={cx('site-nav-item', active && 'active')} aria-current={active ? 'page' : undefined}>
              {SECTION_ICONS[s.path]?.()}
              <span>{s.title}</span>
            </a>
          );
        })}
      </nav>

      <div className="header-tools">
        <AccentPicker />
        <ThemeSwitch />
      </div>
    </header>
  );
}

const navIcon = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, className: 'nav-icon' } as const;

/** Flask (hands-on demos), map (case studies to explore), document (articles). */
const SECTION_ICONS: Record<string, () => JSX.Element> = {
  '/use-cases': () => (
    <svg {...navIcon}>
      <path d="M9 3h6M10 3v6l-5.2 8.7A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-3.3L14 9V3" />
      <path d="M7.5 15h9" />
    </svg>
  ),
  '/case-studies': () => (
    <svg {...navIcon}>
      <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </svg>
  ),
  '/articles': () => (
    <svg {...navIcon}>
      <path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" />
      <path d="M14 3v5h5M8.5 13h7M8.5 17h5" />
    </svg>
  ),
};

/** Palette button opening a small panel of accent colours. */
function AccentPicker() {
  const [accent, setAccent] = useAccent();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="accent-picker" ref={ref}>
      <button
        type="button"
        className={cx('icon-btn', open && 'active')}
        aria-label="Accent colour"
        title="Accent colour"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <PaletteIcon />
      </button>
      {open && (
        <div className="accent-menu" role="radiogroup" aria-label="Accent colour">
          <div className="accent-menu-title">Accent colour</div>
          <div className="accent-grid">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={accent === a.id}
                aria-label={a.name}
                className={cx('accent-option', accent === a.id && 'active')}
                onClick={() => setAccent(a.id)}
                title={a.name}
              >
                <span className="swatch" style={{ '--sw-light': a.light.accent, '--sw-dark': a.dark.accent } as CSSProperties}>
                  {accent === a.id && <CheckIcon />}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const THEMES: { value: ThemePref; label: string; Icon: () => JSX.Element }[] = [
  { value: 'light', label: 'Light theme', Icon: SunIcon },
  { value: 'dark', label: 'Dark theme', Icon: MoonIcon },
  { value: 'system', label: 'Follow system theme', Icon: AutoIcon },
];

function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Theme">
      {THEMES.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
          className={cx(theme === value && 'active')}
          onClick={() => setTheme(value)}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}

const iconProps = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

function SunIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg {...iconProps}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

/** Half-filled circle: "follow the system setting". */
function AutoIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg {...iconProps} width={17} height={17}>
      <path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4.1-4-7.2-9-7.2z" />
      <circle cx="7.5" cy="11" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="7" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="7" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="17.2" cy="10.5" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

