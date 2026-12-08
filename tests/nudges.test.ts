import { describe, expect, it } from 'vitest';
import { applyRaise, handlePayday, paydayDue, paydayMoves, paydaysBetween, perPayday } from '../src/lib/nudges';
import { emptyState } from '../src/lib/defaults';
import type { AppState } from '../src/lib/types';

const state = (): AppState => {
  const s = emptyState();
  s.goals = [
    { id: 'house', name: 'House', target: 40_000_00, saved: 1_000_00 },
    { id: 'em', name: 'Emergency', target: 9_000_00, saved: 9_000_00 },
  ];
  s.plans.nudges = { payday: { frequency: 'biweekly', next: '2026-12-11' }, weekly: { house: 25_00, em: 10_00 }, raise: { goalId: 'house', extraWeekly: 15_00 } };
  return s;
};

describe('savings nudges', () => {
  it('turns a weekly amount into a payday amount', () => {
    expect(perPayday(25_00, 'weekly')).toBe(25_00);
    expect(perPayday(25_00, 'biweekly')).toBe(50_00);
    expect(perPayday(24_00, 'semimonthly')).toBe(52_00);
    expect(perPayday(12_00, 'monthly')).toBe(52_00);
  });
  it('finds paydays before and after the one you entered', () => {
    expect(paydaysBetween({ frequency: 'biweekly', next: '2026-12-11' }, '2026-11-20', '2026-12-31')).toEqual(['2026-11-27', '2026-12-11', '2026-12-25']);
    expect(paydaysBetween({ frequency: 'semimonthly', next: '2026-12-01' }, '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-16']);
    expect(paydaysBetween({ frequency: 'monthly', next: '2027-01-15' }, '2026-11-01', '2026-12-31')).toEqual(['2026-11-15', '2026-12-15']);
  });
  it('asks on payday and for 3 days after, once', () => {
    let s = state();
    expect(paydayDue(s.plans.nudges, '2026-12-10')).toBeNull();
    expect(paydayDue(s.plans.nudges, '2026-12-11')).toBe('2026-12-11');
    expect(paydayDue(s.plans.nudges, '2026-12-14')).toBe('2026-12-11');
    expect(paydayDue(s.plans.nudges, '2026-12-15')).toBeNull();
    s = handlePayday(s, '2026-12-11', true);
    expect(paydayDue(s.plans.nudges, '2026-12-12')).toBeNull();
  });
  it('moving adds to goals that are not full yet; skipping moves nothing', () => {
    const s = state();
    expect(paydayMoves(s)).toEqual([{ goalId: 'house', name: 'House', amount: 50_00 }]);
    expect(handlePayday(s, '2026-12-11', true).goals[0].saved).toBe(1_050_00);
    expect(handlePayday(s, '2026-12-11', false).goals[0].saved).toBe(1_000_00);
    const twice = handlePayday(handlePayday(s, '2026-12-11', true), '2026-12-11', true);
    expect(twice.goals[0].saved).toBe(1_050_00);
  });
  it('a raise adds the promised amount to weekly saving', () => {
    const s = applyRaise(state());
    expect(s.plans.nudges!.weekly.house).toBe(40_00);
    expect(s.plans.nudges!.raise).toBeNull();
  });
});
