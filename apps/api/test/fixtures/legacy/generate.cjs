// Runs the legacy app's real rent schedule at fixed moments and writes its output as golden fixtures.
// Run with TZ=America/Los_Angeles node generate.cjs  (the legacy server runs in Pacific time).
const fs = require('fs');
const { buildRentSchedule } = require('./rentSchedule.legacy.cjs');
const RealDate = Date;

function at(nowIso, fn) {
  const fixed = new RealDate(nowIso).getTime();
  global.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
  try { return fn(); } finally { global.Date = RealDate; }
}

const cases = [
  { name: 'flat late fee, mid lease, one month overdue', now: '2026-12-19T10:00:00', tenant: { leaseStart: '2026-03-01T12:00:00', leaseEnd: '2027-02-28T12:00:00', rentAmount: 3450, rentDueDay: 1, gracePeriodDays: 5, lateFeeAmount: 75, petFee: 35, parkingFee: 0, storageFee: 0, otherFees: [{ label: 'Water', amount: 40, recurring: true }, { label: 'Key copy', amount: 25, recurring: false }] } },
  { name: 'inside the grace period', now: '2026-12-03T09:30:00', tenant: { leaseStart: '2026-06-01T12:00:00', leaseEnd: '2027-05-31T12:00:00', rentAmount: 2875, rentDueDay: 1, gracePeriodDays: 5, lateFeePercent: 5 } },
  { name: 'percent late fee, due on the 15th, overdue', now: '2026-12-28T18:00:00', tenant: { leaseStart: '2026-09-15T12:00:00', leaseEnd: '2027-09-14T12:00:00', rentAmount: 4600, rentDueDay: 15, gracePeriodDays: 3, lateFeePercent: 10 } },
  { name: 'due day 31 is capped at 28', now: '2027-01-10T08:00:00', tenant: { leaseStart: '2026-11-01T12:00:00', leaseEnd: '2027-10-31T12:00:00', rentAmount: 1990, rentDueDay: 31, gracePeriodDays: 0, lateFeeAmount: 50 } },
  { name: 'on the last grace day', now: '2026-12-06T13:00:00', tenant: { leaseStart: '2026-12-01T12:00:00', leaseEnd: '2027-11-30T12:00:00', rentAmount: 3990, rentDueDay: 1, gracePeriodDays: 5, lateFeeAmount: 100 } },
  { name: 'lease not started yet', now: '2026-12-19T10:00:00', tenant: { leaseStart: '2027-02-01T12:00:00', leaseEnd: '2028-01-31T12:00:00', rentAmount: 3550, rentDueDay: 1, gracePeriodDays: 5 } },
];

const out = cases.map((c) => ({ ...c, legacy: at(c.now, () => buildRentSchedule(c.tenant)) }));
fs.writeFileSync(__dirname + '/rentSchedule.golden.json', JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote ${out.length} cases`);
