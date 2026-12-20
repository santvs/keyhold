/**
 * Posting templates: each ledger kind (the transaction types of the app Keyhold replaces) becomes
 * balanced debit and credit lines. The ledger is kept per property from the owner's side, so
 * "owner balance" is income minus expenses minus payouts, the same net the old statements showed.
 *
 * Documented fix: a security deposit is held as a liability (deposits_held), not counted as the
 * owner's income as the old app did; it moves to the owner only when it is kept at move out.
 */
import type { LedgerKind } from '@keyhold/db';

export type Account =
  | 'cash' | 'deposits_held' | 'owner_contributions' | 'owner_distributions'
  | 'rent_income' | 'late_fee_income' | 'pet_fee_income' | 'other_income'
  | 'management_fees' | 'leasing_fees' | 'maintenance' | 'repairs' | 'insurance' | 'utilities' | 'other_expenses';

export interface Line { account: Account; debitCents: number; creditCents: number }

/** Debit account, credit account. */
const TEMPLATES: Record<LedgerKind, [Account, Account]> = {
  rent_collected: ['cash', 'rent_income'],
  late_fee: ['cash', 'late_fee_income'],
  pet_fee: ['cash', 'pet_fee_income'],
  security_deposit: ['cash', 'deposits_held'],
  other_income: ['cash', 'other_income'],
  fee_payment_received: ['cash', 'owner_contributions'],
  management_fee: ['management_fees', 'cash'],
  leasing_fee: ['leasing_fees', 'cash'],
  maintenance_bill: ['maintenance', 'cash'],
  repair_cost: ['repairs', 'cash'],
  insurance: ['insurance', 'cash'],
  utilities: ['utilities', 'cash'],
  other_expense: ['other_expenses', 'cash'],
  owner_draw: ['owner_distributions', 'cash'],
  owner_disbursement: ['owner_distributions', 'cash'],
  owner_refund: ['owner_distributions', 'cash'],
};

export const HARVIN_TYPES = Object.keys(TEMPLATES) as LedgerKind[];

export function linesFor(kind: LedgerKind, amountCents: number): Line[] {
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error('Amount must be a positive number of cents');
  const [debit, credit] = TEMPLATES[kind];
  return [
    { account: debit, debitCents: amountCents, creditCents: 0 },
    { account: credit, debitCents: 0, creditCents: amountCents },
  ];
}

/** Accounts that change what the owner is owed. Cash and deposits held do not. */
const OWNER_ACCOUNTS = new Set<Account>([
  'owner_contributions', 'owner_distributions', 'rent_income', 'late_fee_income', 'pet_fee_income', 'other_income',
  'management_fees', 'leasing_fees', 'maintenance', 'repairs', 'insurance', 'utilities', 'other_expenses',
]);

export function ownerEffect(lines: { account: string; debitCents: number; creditCents: number }[]): number {
  return lines.reduce((s, l) => (OWNER_ACCOUNTS.has(l.account as Account) ? s + l.creditCents - l.debitCents : s), 0);
}

export const swap = (lines: Line[]): Line[] => lines.map((l) => ({ ...l, debitCents: l.creditCents, creditCents: l.debitCents }));
