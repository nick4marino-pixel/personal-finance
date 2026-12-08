import { describe, expect, it } from 'vitest';
import { comfort, comfortablePrice, defaultHousePlan, houseCosts, monthlyPI, monthWhenBalanceReaches, weeksToGoal } from '../src/lib/house';
import { fig } from '../src/lib/figures';

const s = { plans: {} };

describe('mortgage math', () => {
  it('matches the standard payment formula', () => {
    // $285,000 at 7.21% for 30 years ≈ $1,936.48 (checked in Python) (research example: "about $1,936")
    expect(monthlyPI(285_000_00, 7.21)).toBe(1936_48);
    expect(monthlyPI(120_000_00, 0, 10)).toBe(1000_00);
    expect(monthlyPI(0, 7)).toBe(0);
  });
  it('finds when PMI ends at 78% of the price', () => {
    // 5% down on $300k: balance from $285k down to $234k
    const m = monthWhenBalanceReaches(285_000_00, 7.21, 234_000_00)!;
    expect(m).toBe(144); // checked in Python: 12 years
  });
  it('uses your own numbers in place of built-in figures', () => {
    expect(fig(s, 'rate')).toBe(7.21);
    expect(fig({ plans: { figures: { rate: 6 } } }, 'rate')).toBe(6);
  });
});

describe('houseCosts', () => {
  it('Philadelphia conventional 5% down', () => {
    const c = houseCosts({ ...defaultHousePlan(), price: 300_000_00, downPct: 5 }, s);
    expect(c.down).toBe(15_000_00);
    expect(c.loanAmount).toBe(285_000_00);
    expect(c.pi).toBe(1936_48);
    expect(c.cash.transferTax).toBe(6867_00); // buyer half of 4.578%
    expect(c.tax).toBe(Math.round((200_000_00 * 1.3998) / 100 / 12)); // after $100k Homestead
    expect(c.mi).toBe(Math.round((285_000_00 * 0.5) / 100 / 12));
    expect(typeof c.miEnds).toBe('number');
    expect(c.cash.total).toBe(c.down + c.cash.transferTax + c.cash.closing + c.cash.reserves);
  });
  it('FHA finances the upfront premium and keeps insurance for life under 10% down', () => {
    const c = houseCosts({ ...defaultHousePlan(), loan: 'fha', downPct: 3 }, s);
    expect(c.down).toBe(10_500_00); // FHA minimum 3.5%
    expect(c.upfrontMI).toBe(Math.round(289_500_00 * 0.0175));
    expect(c.miEnds).toBe('life');
  });
  it('20% down has no mortgage insurance', () => {
    const c = houseCosts({ ...defaultHousePlan(), downPct: 20 }, s);
    expect(c.mi).toBe(0);
    expect(c.miEnds).toBeNull();
  });
  it('counts a $0 student loan payment differently by loan type', () => {
    const p = { ...defaultHousePlan(), studentBalance: 60_000_00, studentPayment: 0, grossIncome: 130_000_00 };
    expect(houseCosts({ ...p, loan: 'fha' }, s).studentCounted).toBe(300_00);
    expect(houseCosts({ ...p, loan: 'conventional' }, s).studentCounted).toBe(0);
  });
  it('rates comfort against 28/36 and the lender maximum', () => {
    const p = { ...defaultHousePlan(), grossIncome: 130_000_00 };
    expect(comfort(houseCosts(p, s), s)).toBe('comfortable');
    expect(comfort(houseCosts({ ...p, price: 450_000_00 }, s), s)).toBe('stretch');
    expect(comfort(houseCosts({ ...p, price: 900_000_00 }, s), s)).toBe('over');
    expect(comfort(houseCosts({ ...p, grossIncome: 0 }, s), s)).toBeNull();
    const top = comfortablePrice(p, s)!;
    expect(comfort(houseCosts({ ...p, price: top }, s), s)).toBe('comfortable');
    expect(comfort(houseCosts({ ...p, price: top + 5_000_00 }, s), s)).not.toBe('comfortable');
  });
});

describe('weeksToGoal', () => {
  it('counts weeks of saving', () => {
    expect(weeksToGoal(1000_00, 0, 25_00)).toBe(40);
    expect(weeksToGoal(1000_00, 1000_00, 0)).toBe(0);
    expect(weeksToGoal(1000_00, 0, 0)).toBeNull();
  });
});
