import test from "node:test";
import assert from "node:assert/strict";
import { fitCanvasToA4 } from "./bookingConfirmation.ts";

test("fits a standard-height booking confirmation across the full printable A4 width", () => {
  const box = fitCanvasToA4(1588, 2000);
  assert.equal(box.width, 190);
  assert.equal(box.x, 10);
  assert.equal(box.y, 10);
  assert.ok(box.y + box.height <= 287);
});

test("scales down a tall booking confirmation so the bottom footer is never clipped", () => {
  const box = fitCanvasToA4(1440, 2400);
  assert.equal(Math.round(box.height * 100) / 100, 277);
  assert.ok(box.y + box.height <= 287 + 1e-9);
  assert.ok(box.x > 10);
  assert.ok(Math.abs(box.x + box.width + box.x - 210) < 1e-6);
});

test("supports vertical centering while keeping margins intact", () => {
  const box = fitCanvasToA4(1000, 1000, { verticalCenter: true });
  assert.equal(box.width, 190);
  assert.equal(box.height, 190);
  assert.equal(box.x, 10);
  assert.equal(box.y, (297 - 190) / 2);
});