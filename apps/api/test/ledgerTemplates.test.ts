import { describe, expect, it } from 'vitest';
import { LEGACY_TYPES, linesFor, ownerEffect } from '../src/modules/ledger/templates.js';

// The legacy LedgerTransaction: these types were credits (raise what the owner is owed), the rest debits.
const LEGACY_CREDITS = ['rent_collected', 'late_fee', 'pet_fee', 'security_deposit', 'other_income', 'fee_payment_received'];

describe('ledger templates', () => {
  it('covers all 16 legacy transaction types', () => {
    expect(LEGACY_TYPES).toHaveLength(16);
  });

  for (const type of LEGACY_TYPES) {
    it(`${type} balances`, () => {
      const lines = linesFor(type, 12345);
      const debits = lines.reduce((s, l) => s + l.debitCents, 0);
      const credits = lines.reduce((s, l) => s + l.creditCents, 0);
      expect(debits).toBe(12345);
      expect(credits).toBe(12345);
      for (const l of lines) expect(l.debitCents === 0 || l.creditCents === 0).toBe(true);
    });

    it(`${type} moves the owner's balance the way the legacy app did`, () => {
      const expected = type === 'security_deposit' ? 0 : LEGACY_CREDITS.includes(type) ? 500 : -500;
      expect(ownerEffect(linesFor(type, 500))).toBe(expected);
    });
  }

  it('holds a security deposit as a liability, not owner money (documented fix)', () => {
    expect(linesFor('security_deposit', 1000).map((l) => l.account)).toEqual(['cash', 'deposits_held']);
  });

  it('rejects amounts that are not positive whole cents', () => {
    expect(() => linesFor('rent_collected', 0)).toThrow();
    expect(() => linesFor('rent_collected', 10.5)).toThrow();
    expect(() => linesFor('rent_collected', -100)).toThrow();
  });
});
