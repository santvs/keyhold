/**
 * Rent schedule: which months are due, which are in their grace period, which are overdue,
 * and what late fee applies. Ported from the legacy app's server/lib/rentSchedule.js,
 * pinned by test/schedule.test.ts against that code's real output.
 *
 * Deliberate changes from the legacy app:
 * - Money is integer cents; a percent late fee keeps its cents instead of rounding to dollars.
 * - Dates are calendar dates (YYYY-MM-DD) in the organization's time zone, never server time.
 * - The schedule ends at the lease end (the legacy app ran every lease to December 2027); a month to
 *   month lease runs 12 months past the current month.
 */
export interface LeaseTerms {
  leaseStart: string;
  leaseEnd: string | null;
  rentCents: number;
  /** Day of the month rent is due; days after the 28th are treated as the 28th. */
  dueDay: number;
  graceDays: number;
  lateFeeCents: number;
  /** Used only when lateFeeCents is 0. */
  lateFeePercent: number;
  recurringFees: { label: string; cents: number }[];
}

export type MonthStatus = 'upcoming' | 'grace_period' | 'overdue';

export interface ScheduleMonth {
  year: number;
  month: number;
  dueDate: string;
  graceEndDate: string;
  baseRentCents: number;
  feesCents: number;
  totalDueCents: number;
  lateFeeCents: number;
  totalWithLateFeeCents: number;
  status: MonthStatus;
  daysOverdue: number;
}

export interface RentSchedule {
  months: ScheduleMonth[];
  summary: {
    totalDueMonthlyCents: number;
    lateFeeCents: number;
    overdueCount: number;
    totalOverdueCents: number;
    currentMonth: ScheduleMonth | null;
  };
}

const DAY = 86_400_000;
const toDay = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
const fromDay = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);
const ymd = (y: number, m: number, d: number) => fromDay(Date.UTC(y, m - 1, d) / DAY);

export function buildRentSchedule(terms: LeaseTerms, today: string): RentSchedule {
  const lateFee = terms.lateFeeCents || (terms.lateFeePercent ? Math.round((terms.rentCents * terms.lateFeePercent) / 100) : 0);
  const fees = terms.recurringFees.reduce((s, f) => s + f.cents, 0);
  const totalDue = terms.rentCents + fees;
  const empty: RentSchedule = { months: [], summary: { totalDueMonthlyCents: totalDue, lateFeeCents: lateFee, overdueCount: 0, totalOverdueCents: 0, currentMonth: null } };
  if (!terms.leaseStart || !terms.rentCents) return empty;

  const todayN = toDay(today);
  const [ty, tm] = [+today.slice(0, 4), +today.slice(5, 7)];
  let y = +terms.leaseStart.slice(0, 4), m = +terms.leaseStart.slice(5, 7);
  const last = terms.leaseEnd
    ? { y: +terms.leaseEnd.slice(0, 4), m: +terms.leaseEnd.slice(5, 7) }
    : { y: ty + 1, m: tm }; // 12 months past the current month
  const day = Math.min(Math.max(terms.dueDay, 1), 28);

  const months: ScheduleMonth[] = [];
  while (y < last.y || (y === last.y && m <= last.m)) {
    const due = ymd(y, m, day);
    const graceEnd = fromDay(toDay(due) + terms.graceDays);
    const status: MonthStatus = todayN < toDay(due) ? 'upcoming' : todayN < toDay(graceEnd) ? 'grace_period' : 'overdue';
    const overdue = status === 'overdue';
    months.push({
      year: y, month: m, dueDate: due, graceEndDate: graceEnd,
      baseRentCents: terms.rentCents, feesCents: fees, totalDueCents: totalDue,
      lateFeeCents: overdue ? lateFee : 0, totalWithLateFeeCents: overdue ? totalDue + lateFee : totalDue,
      status, daysOverdue: overdue ? todayN - toDay(graceEnd) : 0,
    });
    if (++m > 12) { m = 1; y++; }
  }

  const overdue = months.filter((x) => x.status === 'overdue');
  return {
    months,
    summary: {
      totalDueMonthlyCents: totalDue, lateFeeCents: lateFee, overdueCount: overdue.length,
      totalOverdueCents: overdue.reduce((s, x) => s + x.totalWithLateFeeCents, 0),
      currentMonth: months.find((x) => x.year === ty && x.month === tm) ?? null,
    },
  };
}
