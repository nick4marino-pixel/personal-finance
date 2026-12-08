import { useRef, type ReactNode } from 'react';
import { IconChevron } from './icons';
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

/** 300000 cents -> "3,000.00" for an input box. */
const plain = (c: Cents) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Dollar input that stores cents. Commits on blur or Enter. */
export function MoneyInput({ value, onChange, label }: { value: Cents; onChange: (c: Cents) => void; label?: string }) {
  return (
    <input
      className="money-input"
      aria-label={label}
      inputMode="decimal"
      defaultValue={plain(value)}
      onFocus={(e) => e.target.select()}
      key={value}
      onBlur={(e) => {
        const c = parseMoney(e.target.value);
        if (c !== null && c !== value) onChange(c);
        else e.target.value = plain(value);
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

/** A card that folds away. Open shows its content; the title row is always a 44px tap target. */
export const Fold = ({ title, note, open, children }: { title: string; note?: ReactNode; open?: boolean; children: ReactNode }) => (
  <details className="card fold" open={open}>
    <summary>
      <h2>{title}</h2>
      <span className="fold-end">{note && <span className="muted small">{note}</span>}<span className="chev"><IconChevron /></span></span>
    </summary>
    <div className="fold-body">{children}</div>
  </details>
);

/** A button that opens a file picker. */
export function FileButton({ label, accept, onFile, primary }: { label: string; accept: string; onFile: (f: File) => void; primary?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={primary ? 'primary' : ''} onClick={() => ref.current?.click()}>{label}</button>
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
    </>
  );
}
