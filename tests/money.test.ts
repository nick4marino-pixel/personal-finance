import { describe, expect, it } from 'vitest';
import { formatCents, parseMoney } from '../src/lib/money';

describe('parseMoney', () => {
  it.each([
    ['$1,234.56', 123456], ['-12', -1200], ['(45.10)', -4510], ['+3.5', 350], ['0.07', 7], ['', null], ['abc', null], [12.345, 1235],
  ])('%s -> %s', (input, out) => expect(parseMoney(input as string)).toBe(out));
  it('formats cents', () => expect(formatCents(-123456)).toBe('\u2212$1,234.56'));
});
