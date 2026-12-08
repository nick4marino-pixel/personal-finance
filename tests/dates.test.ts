import { describe, expect, it } from 'vitest';
import { advance, occurrences, shiftMonth } from '../src/lib/dates';

describe('dates', () => {
  it('shifts months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
  it('clamps month-end bills and keeps the anchor day', () => {
    expect(advance('2027-01-31', 'monthly')).toBe('2027-02-28');
    expect(occurrences('2027-01-31', 'monthly', '2027-01-01', '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });
  it('lists biweekly occurrences in a window', () => {
    expect(occurrences('2026-12-04', 'biweekly', '2026-12-10', '2027-01-10')).toEqual(['2026-12-18', '2027-01-01']);
  });
});
