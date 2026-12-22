import seed from "../public/snapshot.json" with { type: "json" };
const endpoint = "https://cardadvisor.in/data/cards.json";
export function validate(d, previous) {
  const date = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    Date.parse(s) < Date.now() + 86400000;
  const num = (v, max = 1e9) => Number.isFinite(v) && v >= 0 && v <= max;
  if (
    d?.schemaVersion !== 8 ||
    d.license !== "CC BY 4.0" ||
    !date(d.asOf) ||
    !Array.isArray(d.cards) ||
    d.cardCount !== d.cards.length ||
    d.cardCount < 100 ||
    d.cardCount > 3000 ||
    (previous &&
      (d.asOf < previous.asOf || d.cardCount < previous.cardCount * 0.85))
  )
    throw Error("Snapshot rejected");
  const keys = new Set();
  for (const c of d.cards) {
    if (
      typeof c.cardKey !== "string" ||
      !/^[a-z0-9-]{1,120}$/.test(c.cardKey) ||
      keys.has(c.cardKey) ||
      typeof c.name !== "string" ||
      !c.name.trim() ||
      c.name.length > 220 ||
      !["OPEN", "INVITE_ONLY", "PAUSED"].includes(c.availability) ||
      !Array.isArray(c.rewards) ||
      c.rewards.length > 150 ||
      !date(c.lastVerified)
    )
      throw Error("Bad product");
    keys.add(c.cardKey);
    for (let k of [
      "annualFeeRs",
      "joiningFeeRs",
      "feeWaiverSpendRs",
      "minSalaryRs",
      "minAgeYears",
      "maxAgeYears",
    ])
      if (c[k] !== null && !num(c[k])) throw Error("Bad number");
    for (let r of c.rewards)
      if (
        typeof r.category !== "string" ||
        !num(r.ratePct, 100) ||
        (r.monthlyCapRs !== null && !num(r.monthlyCapRs)) ||
        (r.merchants !== null && typeof r.merchants !== "string")
      )
        throw Error("Bad reward");
  }
  return d;
}

let data = seed,
  last = 0,
  pending,
  fallback = true;
export async function lookup(req, res, route) {
  if (req.method !== "GET" && req.method !== "HEAD")
    return new Response("GET only", { status: 405 });
  if (Date.now() - last > (fallback ? 60000 : 21600000)) {
    pending ??= fetch(endpoint, {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    })
      .then(async (r) => {
        if (!r.ok) throw Error("Upstream unavailable");
        data = validate(await r.json(), data);
        fallback = false;
      })
      .catch(() => {
        fallback = true;
      })
      .finally(() => {
        pending = null;
        last = Date.now();
      });
    await pending;
  }
  let body = data,
    status = 200;
  if (route === "status")
    body = {
      cardCount: data.cardCount,
      asOf: data.asOf,
      fallback,
      checked: new Date(last).toISOString(),
    };
  if (route === "item") {
    const card = data.cards.find(
      (c) =>
        c.cardKey ===
        new URL(req.url, "http://localhost").pathname.split("/").pop(),
    );
    if (!card) {
      status = 404;
      body = { error: "Unknown card" };
    } else
      body = {
        card,
        publisher: data.publisher,
        license: data.license,
        homepage: data.homepage,
        asOf: data.asOf,
      };
  }
  return Response.json(body, {
    status,
    headers: {
      "X-Cardwise-Cache": fallback ? "fallback" : "live",
      "Cache-Control": fallback
        ? "public, s-maxage=60"
        : "public, s-maxage=3600, stale-while-revalidate=600",
    },
  });
}
