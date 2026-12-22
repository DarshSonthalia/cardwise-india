import { test } from "node:test";
import assert from "node:assert/strict";
import data from "../public/snapshot.json" with { type: "json" };
import { validate } from "../lib/feed.js";
import { GET as all } from "../api/v1/cards.js";
import { GET as item } from "../api/v1/cards/[slug].js";
import { GET as status } from "../api/v1/status.js";
test("Reject invalid, duplicate and regressing data", () => {
  assert.equal(validate(data).cards.length, data.cardCount);
  for (const change of [
    { schemaVersion: 55 },
    { asOf: "2010-01-01" },
    { cards: data.cards.slice(1) },
    { cards: [data.cards[1], ...data.cards.slice(1)] },
  ])
    assert.throws(() => validate({ ...data, ...change }, data));
});
test("Offline fallback and individual lookups", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  const request = (s) => new Request("https://example.com/api/v1/" + s);
  assert.equal((await (await status(request("status"))).json()).fallback, true);
  assert.equal(
    (await (await all(request("cards"))).json()).cardCount,
    data.cardCount,
  );
  assert.equal(
    (await (await item(request("cards/sbi-cashback"))).json()).card.cardKey,
    "sbi-cashback",
  );
  assert.equal((await item(request("cards/unknown"))).status, 404);
});
