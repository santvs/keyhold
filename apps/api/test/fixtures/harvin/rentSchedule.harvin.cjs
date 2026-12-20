// Verbatim copy of harvinproperties-app/server/lib/rentSchedule.js (Dec 2026), kept only to
// generate golden fixtures. Keyhold's port lives in src/modules/charges/schedule.ts.
function buildRentSchedule(tenant) {
  const now   = new Date();
  const start = tenant.leaseStart ? new Date(tenant.leaseStart) : null;
  const end   = tenant.leaseEnd   ? new Date(tenant.leaseEnd)   : null;
  if (!start || !tenant.rentAmount) return { schedule: [], summary: null };

  const dueDay      = tenant.rentDueDay || 1;
  const grace       = tenant.gracePeriodDays ?? 5;
  const lateFeeFlat = tenant.lateFeeAmount || 0;
  const lateFeeAmt  = lateFeeFlat || (tenant.lateFeePercent
    ? Math.round(tenant.rentAmount * tenant.lateFeePercent / 100) : 0);
  const baseRent    = tenant.rentAmount || 0;
  const fees        = (tenant.petFee || 0) + (tenant.parkingFee || 0) + (tenant.storageFee || 0);
  const otherFees   = (tenant.otherFees || []).filter(f => f.recurring).reduce((s, f) => s + (f.amount || 0), 0);
  const totalDue    = baseRent + fees + otherFees;

  const schedule = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const endBound = end
    ? new Date(Math.max(end.getTime(), new Date(2027, 11, 31).getTime()))
    : new Date(2027, 11, 31);

  while (cursor <= endBound && schedule.length < 36) {
    const dueDate   = new Date(cursor.getFullYear(), cursor.getMonth(), Math.min(dueDay, 28));
    const graceEnd  = new Date(dueDate);
    graceEnd.setDate(graceEnd.getDate() + grace);
    const isPast    = dueDate < now;
    const isOverdue = isPast && now > graceEnd;

    let status = 'upcoming';
    if (isPast && !isOverdue) status = 'grace_period';
    if (isOverdue)            status = 'overdue';

    schedule.push({
      month:            cursor.getMonth() + 1,
      year:             cursor.getFullYear(),
      label:            cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      dueDate:          dueDate.toISOString(),
      graceEndDate:     graceEnd.toISOString(),
      totalDue,
      baseRent,
      fees:             fees + otherFees,
      lateFee:          isOverdue ? lateFeeAmt : 0,
      totalWithLateFee: isOverdue ? totalDue + lateFeeAmt : totalDue,
      status,
      daysOverdue:      isOverdue ? Math.floor((now - graceEnd) / (1000 * 60 * 60 * 24)) : 0,
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  const overdueMonths = schedule.filter(s => s.status === 'overdue');
  const totalOverdue  = overdueMonths.reduce((a, s) => a + s.totalWithLateFee, 0);
  const currentMonth  = schedule.find(
    s => s.month === now.getMonth() + 1 && s.year === now.getFullYear()
  );

  return {
    schedule,
    summary: {
      totalDueMonthly: totalDue,
      lateFeeAmount:   lateFeeAmt,
      gracePeriodDays: grace,
      rentDueDay:      dueDay,
      overdueCount:    overdueMonths.length,
      totalOverdue,
      currentMonth,
      breakdown: {
        baseRent,
        petFee:     tenant.petFee || 0,
        parkingFee: tenant.parkingFee || 0,
        storageFee: tenant.storageFee || 0,
        otherFees,
      },
    },
  };
}
module.exports = { buildRentSchedule };
