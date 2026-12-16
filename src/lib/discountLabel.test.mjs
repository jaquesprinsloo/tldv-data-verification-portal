import test from "node:test";
import assert from "node:assert/strict";
import { discountExportLabel, DISCOUNT_APPLIES_LABEL, DISCOUNT_NOT_APPLIED_LABEL } from "./discountLabel.ts";
import { readPendingPtvsCandidates } from "./ptvsPendingCandidates.ts";

test("a PTVS-discounted check exports as pre-employment on record, discount applies", () => {
  assert.equal(discountExportLabel({ isPtvsDiscount: true }), DISCOUNT_APPLIES_LABEL);
});

test("a TLDV-discounted check exports with the same wording", () => {
  assert.equal(discountExportLabel({ isTldvInternal: true }), DISCOUNT_APPLIES_LABEL);
});

test("discount wording never names TLDV or PTVS", () => {
  for (const label of [DISCOUNT_APPLIES_LABEL, DISCOUNT_NOT_APPLIED_LABEL]) {
    assert.doesNotMatch(label, /tldv|ptvs/i);
  }
});

test("a check without a discount exports as no pre-employment on record", () => {
  assert.equal(discountExportLabel({ isTldvInternal: false, isPtvsDiscount: false }), DISCOUNT_NOT_APPLIED_LABEL);
});

test("a PTVS check invoiced in its own account stays pending for PTVS until PTVS is invoiced", async () => {
  const rows = [
    { id: "a", submission_id: "s1", is_ptvs_discount: true, invoice_batch_id: "store-invoice", ptvs_invoice_batch_id: null },
    { id: "b", submission_id: "s1", is_ptvs_discount: true, invoice_batch_id: "store-invoice", ptvs_invoice_batch_id: "ptvs-invoice" },
    { id: "c", submission_id: "s1", is_ptvs_discount: true, invoice_batch_id: null, ptvs_invoice_batch_id: null },
  ];
  const pending = await readPendingPtvsCandidates(async (from) => ({ data: from === 0 ? rows : [], error: null }), ["s1"]);
  assert.deepEqual(pending.map((r) => r.id), ["a", "c"]);
});
