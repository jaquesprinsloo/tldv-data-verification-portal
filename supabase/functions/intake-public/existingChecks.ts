// Rules for people who already have a risk assessment on record when a new
// request names them. Shared by the intake function and its tests.

export type ExistingCheck = {
  id_number: string;
  order_number: string;
  /** ISO date-time the earlier submission was done; null when the archive has no date. */
  submitted_at: string | null;
  /** True while the earlier request is still waiting to be processed. */
  pending: boolean;
};

export type ExistingCheckRow = {
  id_number: string | null;
  order_number: string | null;
  submitted_at: string | null;
  pending?: boolean;
};

export const normalizeIdNumber = (value: string | null | undefined) =>
  (value ?? '').replace(/\s+/g, '').toUpperCase();

/** Historical imports without a date on the spreadsheet carry a placeholder timestamp. */
export const submittedAtFor = (orderNumber: string, createdAt: string | null) =>
  /^ARC-NODATE/i.test(orderNumber) ? null : createdAt;

/** One entry per ID number: the most recent earlier submission. */
export function latestChecksById(rows: ExistingCheckRow[]): ExistingCheck[] {
  const latest = new Map<string, ExistingCheck>();
  for (const row of rows) {
    const id = normalizeIdNumber(row.id_number);
    if (!id || !row.order_number) continue;
    const next: ExistingCheck = { id_number: id, order_number: row.order_number, submitted_at: row.submitted_at, pending: !!row.pending };
    const current = latest.get(id);
    if (!current || (next.submitted_at ?? '') > (current.submitted_at ?? '')) latest.set(id, next);
  }
  return [...latest.values()];
}

/** People already on record whose resubmission the submitter has not confirmed. */
export function unconfirmedExisting(checks: ExistingCheck[], submittedIds: string[], confirmedIds: string[]): ExistingCheck[] {
  const submitted = new Set(submittedIds.map(normalizeIdNumber));
  const confirmed = new Set(confirmedIds.map(normalizeIdNumber));
  return checks.filter((c) => submitted.has(c.id_number) && !confirmed.has(c.id_number));
}
