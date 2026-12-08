import type { AppState } from '../lib/types';
import { fig, figure, WHO_TEXT } from '../lib/figures';
import { Fold } from './ui';

type Update = (fn: (s: AppState) => AppState) => void;

const asOf = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/** The outside numbers a planner uses, each with its source, "as of" date, and a box to change it. */
export function FigureList({ state, update, ids, title = 'Numbers this uses' }: { state: AppState; update: Update; ids: string[]; title?: string }) {
  const own = state.plans.figures ?? {};
  const set = (id: string, v: number | null) =>
    update((s) => {
      const figures = { ...(s.plans.figures ?? {}) };
      if (v === null) delete figures[id];
      else figures[id] = v;
      return { ...s, plans: { ...s.plans, figures } };
    });
  const whos = [...new Set(ids.map((id) => figure(id).who).filter(Boolean))] as (keyof typeof WHO_TEXT)[];
  return (
    <Fold title={title} note={`${ids.length}`}>
      <p className="hint">Change any number to match your own quote. Numbers marked "verify" come from rules of thumb or secondary sources. {whos.map((w) => WHO_TEXT[w]).join(' ')}</p>
      <ul className="list figures">
        {ids.map((id) => {
          const f = figure(id);
          const changed = typeof own[id] === 'number';
          return (
            <li key={id}>
              <div className="main">
                <span className="label">{f.label}{f.verify && <span className="tag warn">verify</span>}</span>
                <span className="meta">
                  <a href={f.url} target="_blank" rel="noopener noreferrer">{f.source}</a>
                  <span>· as of {asOf(f.asOf)}</span>
                  {changed && <button className="link small" onClick={() => set(id, null)}>Use {fmt(f.value, f.unit)} again</button>}
                </span>
              </div>
              <label className="fig-input">
                {(f.unit === '$' || f.unit === '$/yr') && <span className="muted">$</span>}
                <input
                  inputMode="decimal"
                  aria-label={f.label}
                  key={fig(state, id)}
                  defaultValue={String(fig(state, id))}
                  onBlur={(e) => {
                    const v = Number(e.target.value.replace(/[$,%\s]/g, ''));
                    if (Number.isFinite(v) && v >= 0 && v !== fig(state, id)) set(id, v === f.value ? null : v);
                    else e.target.value = String(fig(state, id));
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
                <span className="muted">{f.unit === '%' ? '%' : f.unit === '$/yr' ? '/yr' : f.unit === 'months' ? 'mo' : ''}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Fold>
  );
}

const fmt = (v: number, unit: string) => (unit === '%' ? `${v}%` : unit === 'months' ? `${v} months` : unit === 'score' ? String(v) : `$${v.toLocaleString('en-US')}`);
