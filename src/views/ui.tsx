import type { ReactNode } from 'react';
import { formatCents, parseMoney } from '../lib/money';
import type { Cents } from '../lib/types';

export const Money = ({ c, signed }: { c: Cents; signed?: boolean }) => (
  <span className={`money ${signed ? (c < 0 ? 'neg' : c > 0 ? 'pos' : '') : ''}`}>{formatCents(c)}</span>
);

export const Card = ({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="card">
    {(title || action) && (
      <header className="card-head">
        {title && <h2>{title}</h2>}
        {action}
      </header>
    )}
    {children}
  </section>
);

export const Stat = ({ label, value, tone }: { label: string; value: ReactNode; tone?: 'pos' | 'neg' }) => (
  <div className={`stat ${tone ?? ''}`}>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
  </div>
);

export const Progress = ({ value, max }: { value: number; max: number }) => {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress-bar ${value > max ? 'over' : ''}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

/** Dollar input that stores cents. Commits on blur or Enter. */
export function MoneyInput({ value, onChange, label }: { value: Cents; onChange: (c: Cents) => void; label?: string }) {
  return (
    <input
      className="money-input"
      aria-label={label}
      inputMode="decimal"
      defaultValue={(value / 100).toFixed(2)}
      key={value}
      onBlur={(e) => {
        const c = parseMoney(e.target.value);
        if (c !== null && c !== value) onChange(c);
        else e.target.value = (value / 100).toFixed(2);
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;
