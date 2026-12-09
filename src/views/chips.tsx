import type { AppState } from '../lib/types';
import { spendingCategories } from '../lib/quick';

/**
 * Category buttons: your most used categories as one-tap chips, and everything else in a menu.
 * Tapping a chip picks it right away.
 */
export function CategoryChips({ state, value, onPick, count = 6, transfers = true, everydayFirst = false, label = 'Category' }: {
  state: AppState;
  value?: string | null;
  onPick: (id: string) => void;
  count?: number;
  transfers?: boolean;
  everydayFirst?: boolean;
  label?: string;
}) {
  const all = spendingCategories(state, { transfers, everydayFirst });
  const top = all.slice(0, count);
  const extra = value && !top.some((c) => c.id === value) ? all.find((c) => c.id === value) : undefined;
  const shown = extra ? [...top, extra] : top;
  const rest = all.filter((c) => !shown.includes(c));
  return (
    <div className="chips" role="group" aria-label={label}>
      {shown.map((c) => (
        <button key={c.id} type="button" className={`chip ${value === c.id ? 'on' : ''}`} aria-pressed={value === c.id} onClick={() => onPick(c.id)}>
          {value === c.id && <span aria-hidden="true">✓ </span>}{c.name}
        </button>
      ))}
      {rest.length > 0 && (
        <select className="chip more" aria-label={`Other ${label.toLowerCase()}`} value="" onChange={(e) => e.target.value && onPick(e.target.value)}>
          <option value="">Other…</option>
          {rest.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
    </div>
  );
}
