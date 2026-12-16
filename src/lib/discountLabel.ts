/**
 * Wording shown in the Discount column of every Excel export. A discounted check
 * (whichever party carries the discount) only ever states that a pre-employment
 * report is on record — it never names TLDV or PTVS to the invoiced client.
 */
export const DISCOUNT_APPLIES_LABEL =
  "Pre Employment report on record - 100% discount on Risk Assessment applies";
export const DISCOUNT_NOT_APPLIED_LABEL =
  "No Pre Employment on record - 100% discount on Risk Assessment does not apply";

export function discountExportLabel(check: { isTldvInternal?: boolean | null; isPtvsDiscount?: boolean | null }): string {
  return check.isTldvInternal || check.isPtvsDiscount ? DISCOUNT_APPLIES_LABEL : DISCOUNT_NOT_APPLIED_LABEL;
}
