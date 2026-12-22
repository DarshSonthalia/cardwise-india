import { test } from "node:test";
import assert from "node:assert/strict";
import {
  goals,
  evaluate,
  magnus,
  annualBonus,
  advance,
  endOf,
} from "../public/engine.js";
const travel = goals({ key: "amex-platinum-travel" }, 0.5, false, 8000);
const date = "2026-12-22";
const p = { year: { spent: 385000, end: "2026-12-31", future: 0 } };
test("No history or unknown plans never create a windfall", () => {
  assert.equal(evaluate(travel, {}, 20000, date).bonus, 0);
  assert.equal(
    evaluate(travel, { year: { ...p.year, future: null } }, 20000, date).bonus,
    0,
  );
});
test("Only incremental benefits count, including at exact boundaries", () => {
  const get = (future, x) =>
    evaluate(travel, { year: { ...p.year, future } }, x, date);
  assert.equal(get(0, 14999).bonus, 0);
  assert.equal(get(0, 15000).bonus, 5000);
  assert.equal(get(15000, 20000).bonus, 0);
  assert.equal(get(5000, 10000).notes[0].status, "projected");
  assert.equal(get(0, 315000).bonus, 13000);
});
test("Record once and ignore expired totals", () => {
  const next = advance(p, 15000, date);
  assert.equal(p.year.spent, 385000);
  assert.equal(evaluate(travel, next, 20000, date).bonus, 0);
  assert.equal(evaluate(travel, p, 20000, "2027-01-01").bonus, 0);
  assert.equal(endOf("quarter", "2026-11-30"), "2026-12-31");
  assert.equal(endOf("month", "2028-02-04"), "2028-02-29");
});
test("Magnus accelerates only the incremental band", () => {
  assert.equal(magnus(20000, 0, 200000).points, 1200);
  assert.equal(magnus(20000, 150000, 200000).points, 3500);
  assert.equal(magnus(20000, 140000, 200000).points, 2350);
  assert.equal(magnus(20000, 340000, 200000).points, 2350);
  assert.equal(magnus(20000, 350000, 200000).points, 1200);
});
test("Calendar bonuses repeat and waivers stay separate from projected bonuses", () => {
  const card = { key: "hdfc-diners-black", fee: 10000, waiver: 800000 };
  const items = goals(card, 1, false);
  assert.equal(annualBonus(items, 133333), 0);
  assert.equal(annualBonus(items, 140000), 40000);
  const sample = { year: { ...p.year, spent: 790000 } };
  assert.equal(evaluate(items, sample, 10000, date).bonus, 11800);
  assert.equal(evaluate(goals(card, 1, true), sample, 10000, date).bonus, 0);
});
