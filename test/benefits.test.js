import test from "node:test";
import assert from "node:assert/strict";
import {
  programs,
  benefitId,
  benefits,
  unit,
  valuedRate,
  countGoal,
  loungeGate,
} from "../public/benefits.js";
import { annualBonus, evaluate, advance } from "../public/engine.js";
import catalog from "../public/snapshot.json" with { type: "json" };
import seed from "../public/lounge-seed.json" with { type: "json" };
import { GET } from "../api/v1/lounges.js";
const day = "2026-12-01",
  end = "2026-12-31";
test("issuer programs match catalog entries and have usable point prices", () => {
  for (const [key, p] of Object.entries(programs)) {
    const c = catalog.cards.find((c) => c.cardKey === key);
    assert.ok(c, key);
    assert.match(p.url, /^https:\/\//);
    if (p.count || p.items.some((i) => i.points)) assert.ok(unit(c) > 0, key);
  }
});
test("Platinum Charge requires paid renewal and a useful voucher, capped at face value", () => {
  const c = { key: "amex-platinum-charge" },
    id = benefitId(programs[c.key].items[0]);
  const prefs = { renew: true, amounts: { [id]: 40000 } };
  const get = (p, waived = false) => benefits(c, 0.25, waived, p);
  assert.deepEqual(get({ ...prefs, renew: false }), []);
  assert.deepEqual(get(prefs, true), []);
  assert.deepEqual(get({ renew: true }), []);
  const progress = { year: { spent: 1980000, future: 0, end } };
  const bonus = (p, n) => evaluate(get(prefs), p, n, day).bonus;
  assert.equal(bonus(progress, 19999), 0);
  assert.equal(bonus(progress, 20000), 35000);
  assert.equal(bonus(advance(progress, 20000, day), 20000), 0);
  progress.year.future = 20000;
  assert.equal(bonus(progress, 20000), 0);
});
test("custom milestones work on an unlisted card without implied payouts", () => {
  const c = { key: "custom" };
  assert.deepEqual(benefits(c, 1, false), []);
  const extra = ["month", "quarter", "year"].map((period, i) => ({
    period,
    target: [100, 300, 1200][i],
    value: 10,
  }));
  const goals = benefits(c, 1, false, { extra });
  assert.equal(annualBonus(goals, 100), 170);
  assert.equal(annualBonus(goals, 99), 0);
});
test("count minimums and enrollment apply separately", () => {
  const c = { key: "amex-mrcc" },
    g = countGoal(c, 0.25);
  const p = { count: { end, spent: 3, future: 0 } };
  assert.equal(advance(p, 1499, day, g.minimum).count.spent, 3);
  assert.equal(advance(p, 1500, day, g.minimum).count.spent, 4);
  assert.equal(benefits(c, 0.25, false).length, 0);
  assert.equal(benefits(c, 0.25, false, { enrol: true })[0].value, 250);
});
test("point overrides leave cash rates unchanged", () => {
  const row = { rewardType: "POINTS", pointValuePaisa: 50, ratePct: 2 };
  assert.equal(valuedRate(row, 1), 4);
  assert.equal(valuedRate({ ...row, rewardType: "CASHBACK" }, 1), 2);
});
test("reject ambiguous lounge thresholds and retain snapshot on invalid updates", async (t) => {
  const r = seed.cards.find((c) => loungeGate(c));
  assert.ok(r);
  assert.equal(loungeGate({ ...r, spendGateTiered: true }), null);
  assert.equal(loungeGate({ ...r, spendGateWindow: "unknown" }), null);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ ...seed, cards: [] }),
  );
  assert.deepEqual(await (await GET()).json(), seed);
});
