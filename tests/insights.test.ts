import { describe, expect, it } from 'vitest';
import { sampleState } from '../src/lib/sample';
import { savingsInsights } from '../src/lib/insights';
import { summarizeMonth } from '../src/lib/budget';

describe('demo data + insights', () => {
  it('produces a sane month and savings tips', () => {
    const s = sampleState('2026-12-20');
    const m = summarizeMonth(s, '2026-12');
    expect(m.income).toBe(4300_00);
    expect(m.spending).toBeGreaterThan(0);
    const tips = savingsInsights(s, '2026-12').map((i) => i.text).join('\n');
    expect(tips).toMatch(/subscriptions cost/);
    expect(tips).toMatch(/Streaming add-on/);
    expect(tips).toMatch(/High-interest debt/);
  });
});
