import { describe, expect, it } from 'vitest';
import { checkPrograms, liquidSavings, phfaIncomeLimit } from '../src/lib/assistance';
import { defaultHousePlan } from '../src/lib/house';

const s = { plans: {} };
const plan = { ...defaultHousePlan(), price: 300_000_00, grossIncome: 128_000_00, creditOk: true };
const find = (id: string, r: ReturnType<typeof checkPrograms>) => r.find((p) => p.id === id)!;

describe('assistance checker', () => {
  it('uses the PHFA income limit for the place and household size', () => {
    expect(phfaIncomeLimit(plan, s)).toBe(147_200_00);
    expect(phfaIncomeLimit({ ...plan, householdSize: 3 }, s)).toBe(171_700_00);
    expect(phfaIncomeLimit({ ...plan, place: 'suburb' }, s)).toBe(122_700_00);
  });
  it('works out amounts as the lesser of a percent or a cap', () => {
    const r = checkPrograms(plan, 10_000_00, s);
    expect(find('ka', r).amount).toBe(6_000_00); // 4% of 300k = 12k, capped at 6k
    expect(find('ka', r).fit).toBe('likely');
    expect(find('pfh', r).amount).toBe(10_000_00); // 6% = 18k, capped at 10k
    expect(find('kfit', r).amount).toBe(15_000_00);
  });
  it('warns about the $50,000 savings cap and the income limit', () => {
    expect(find('ka', checkPrograms(plan, 60_000_00, s)).fit).toBe('no');
    expect(find('ka', checkPrograms(plan, 60_000_00, s)).reasons.join(' ')).toMatch(/at most \$50,000/);
    expect(find('ka', checkPrograms({ ...plan, place: 'suburb' }, 0, s)).fit).toBe('no'); // 128k > 122.7k
    expect(find('ka', checkPrograms({ ...plan, creditOk: null }, 0, s)).fit).toBe('check');
  });
  it('Philly First Home is city-only and not for condos; HOMEstead is paused', () => {
    expect(find('pfh', checkPrograms({ ...plan, propertyType: 'condo' }, 0, s)).fit).toBe('no');
    expect(checkPrograms({ ...plan, place: 'suburb' }, 0, s).some((p) => p.id === 'pfh')).toBe(false);
    expect(find('homestead', checkPrograms(plan, 0, s)).fit).toBe('no');
  });
  it('counts cash, checking and savings as savings', () => {
    expect(
      liquidSavings({
        accounts: [
          { id: '1', name: 'c', kind: 'checking', balance: 100 },
          { id: '2', name: 's', kind: 'savings', balance: 50 },
          { id: '3', name: 'cc', kind: 'credit', balance: 999 },
          { id: '4', name: 'r', kind: 'investment', balance: 999 },
        ],
      }),
    ).toBe(150);
  });
});
