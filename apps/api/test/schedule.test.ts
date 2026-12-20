import { describe, expect, it } from 'vitest';
import golden from './fixtures/legacy/rentSchedule.golden.json';
import { buildRentSchedule, type LeaseTerms } from '../src/modules/charges/schedule.js';

// The legacy app stores dollars and Date objects in Pacific time; Keyhold stores cents and calendar dates.
const pacificDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
const cents = (d: number) => Math.round(d * 100);

function termsFrom(t: (typeof golden)[number]['tenant']): LeaseTerms {
  const recurring = [
    ...(t.petFee ? [{ label: 'Pet fee', cents: cents(t.petFee) }] : []),
    ...(t.parkingFee ? [{ label: 'Parking', cents: cents(t.parkingFee) }] : []),
    ...(t.storageFee ? [{ label: 'Storage', cents: cents(t.storageFee) }] : []),
    ...((t.otherFees ?? []).filter((f) => f.recurring).map((f) => ({ label: f.label, cents: cents(f.amount) }))),
  ];
  return {
    leaseStart: t.leaseStart.slice(0, 10), leaseEnd: t.leaseEnd?.slice(0, 10) ?? null,
    rentCents: cents(t.rentAmount), dueDay: t.rentDueDay ?? 1, graceDays: t.gracePeriodDays ?? 5,
    lateFeeCents: t.lateFeeAmount ? cents(t.lateFeeAmount) : 0, lateFeePercent: t.lateFeePercent ?? 0, recurringFees: recurring,
  };
}

// Documented fix: a percent late fee keeps its cents. The legacy app rounded it to whole dollars,
// so for percent cases the expected late fee is recomputed in cents; everything else is the legacy app's.
function lateFeeFix(t: (typeof golden)[number]['tenant']) {
  if (t.lateFeeAmount || !t.lateFeePercent) return () => 0;
  const legacy = Math.round((t.rentAmount * t.lateFeePercent) / 100) * 100;
  const exact = Math.round((cents(t.rentAmount) * t.lateFeePercent) / 100);
  return (legacyLateFee: number) => (legacyLateFee ? exact - legacy : 0);
}

describe('rent schedule matches the legacy app', () => {
  for (const c of golden) {
    it(c.name, () => {
      const ours = buildRentSchedule(termsFrom(c.tenant), c.now.slice(0, 10));
      const fix = lateFeeFix(c.tenant);
      const theirs = c.legacy.schedule.slice(0, ours.months.length).map((m) => {
        const d = fix(m.lateFee) / 100;
        return { ...m, lateFee: m.lateFee + d, totalWithLateFee: m.totalWithLateFee + d };
      });
      expect(ours.months.map((m) => ({ year: m.year, month: m.month, dueDate: m.dueDate, status: m.status, daysOverdue: m.daysOverdue,
        baseRent: m.baseRentCents, fees: m.feesCents, totalDue: m.totalDueCents, lateFee: m.lateFeeCents, totalWithLateFee: m.totalWithLateFeeCents })))
        .toEqual(theirs.map((m) => ({ year: m.year, month: m.month, dueDate: pacificDate(m.dueDate), status: m.status, daysOverdue: m.daysOverdue,
          baseRent: cents(m.baseRent), fees: cents(m.fees), totalDue: cents(m.totalDue), lateFee: cents(m.lateFee), totalWithLateFee: cents(m.totalWithLateFee) })));
      expect(ours.summary.overdueCount).toBe(c.legacy.summary!.overdueCount);
      expect(ours.summary.totalOverdueCents).toBe(theirs.filter((m) => m.status === 'overdue').reduce((a, m) => a + cents(m.totalWithLateFee), 0));
      expect(cents(c.legacy.summary!.totalOverdue) + (fix(1) / 100) * 100 * c.legacy.summary!.overdueCount).toBe(ours.summary.totalOverdueCents);
    });
  }
});

describe('deliberate fixes over the legacy app', () => {
  const base: LeaseTerms = { leaseStart: '2026-03-01', leaseEnd: '2027-02-28', rentCents: 345000, dueDay: 1, graceDays: 5, lateFeeCents: 7500, lateFeePercent: 0, recurringFees: [] };

  it('stops at the lease end instead of running to December 2027', () => {
    const months = buildRentSchedule(base, '2026-12-19').months;
    expect(months.at(-1)).toMatchObject({ year: 2027, month: 2 });
    expect(months).toHaveLength(12);
  });

  it('runs a month to month lease 12 months past the current month, with no fixed end year', () => {
    const months = buildRentSchedule({ ...base, leaseStart: '2028-01-01', leaseEnd: null }, '2028-06-10').months;
    expect(months.at(-1)).toMatchObject({ year: 2029, month: 6 });
  });

  it('keeps a percent late fee to the cent instead of rounding to whole dollars', () => {
    const s = buildRentSchedule({ ...base, rentCents: 333300, lateFeeCents: 0, lateFeePercent: 5 }, '2026-12-19');
    expect(s.summary.lateFeeCents).toBe(16665); // The legacy app would charge $167
  });

  it('returns nothing without a start date or rent', () => {
    expect(buildRentSchedule({ ...base, rentCents: 0 }, '2026-12-19').months).toEqual([]);
  });
});
