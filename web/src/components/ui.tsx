import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib.ts';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'default'; size?: 'sm' | 'md' };

export function Button({ variant = 'default', size = 'md', className, ...props }: ButtonProps) {
  return <button {...props} className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)} />;
}

export function Panel({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('panel', className)}>
      {(title || actions) && (
        <header className="panel-head">
          <h3>{title}</h3>
          <div className="row gap-sm">{actions}</div>
        </header>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

/** Shows the Valkey command a control maps to, e.g. <Cmd>INCRBY counter 1</Cmd>. */
export function Cmd({ children }: { children: ReactNode }) {
  return <code className="cmd">{children}</code>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={cx('switch', checked && 'on')} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={cx(value === o.value && 'active')} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
