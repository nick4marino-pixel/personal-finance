import { describe, expect, it } from 'vitest';
import { compareFiling, defaultFilingPlan, ibrMonthly, povertyLine, rapMonthly } from '../src/lib/filing';

const s = { plans: {} };

describe('RAP', () => {
  it('uses the AGI bracket percent on all income', () => {
    expect(rapMonthly(8_000_00, 0)).toBe(10_00); // $120 a year
    expect(rapMonthly(15_000_00, 0)).toBe(12_50); // 1% of 15k / 12
    expect(rapMonthly(65_000_00, 0)).toBe(325_00); // 6% of 65k / 12
    expect(rapMonthly(130_000_00, 0)).toBe(1_083_33); // 10% of 130k / 12
  });
  it('takes off $50 per dependent, never under $10', () => {
    expect(rapMonthly(65_000_00, 2)).toBe(225_00);
    expect(rapMonthly(15_000_00, 1)).toBe(10_00);
  });
});

describe('IBR', () => {
  it('charges 10% of income above 150% of the poverty line, capped at the standard payment', () => {
    expect(povertyLine(2, s)).toBe(21_640_00);
    expect(povertyLine(1, s)).toBe(15_960_00);
    expect(povertyLine(3, s)).toBe(27_320_00);
    // 65,000 - 1.5 × 21,640 = 32,540 → 10% / 12 = 271.17
    expect(ibrMonthly(65_000_00, 2, 0, s)).toBe(271_17);
    expect(ibrMonthly(65_000_00, 2, 200_00, s)).toBe(200_00);
    expect(ibrMonthly(20_000_00, 2, 0, s)).toBe(0);
  });
});

describe('file jointly or separately', () => {
  it('filing separately leaves the other income out', () => {
    const p = { ...defaultFilingPlan(), agi: { a: 65_000_00, b: 65_000_00 }, loans: { a: 40_000_00, b: 0 }, plan: 'rap' as const, extraTax: 1_500_00 };
    const c = compareFiling(p, s);
    expect(c.joint.total).toBe(1_083_33); // 10% of 130k, all on A's loans
    expect(c.joint.b).toBe(0);
    expect(c.separate.total).toBe(325_00); // 6% of 65k
    expect(c.loanSavings).toBe((1_083_33 - 325_00) * 12);
    expect(c.net).toBe(c.loanSavings - 1_500_00);
  });
  it('splits a joint payment by each person\'s share of the loans', () => {
    const p = { ...defaultFilingPlan(), agi: { a: 70_000_00, b: 50_000_00 }, loans: { a: 30_000_00, b: 10_000_00 }, plan: 'ibr' as const };
    const c = compareFiling(p, s);
    expect(c.joint.a / c.joint.total).toBeCloseTo(0.75, 2);
  });
  it('puts the kids on whichever return saves more', () => {
    const p = { ...defaultFilingPlan(), agi: { a: 65_000_00, b: 65_000_00 }, loans: { a: 40_000_00, b: 0 }, dependents: 2 };
    expect(compareFiling(p, s).separate.a).toBe(225_00);
  });
});
