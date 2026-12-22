import seed from "../../public/lounge-seed.json" with { type: "json" };
let latest = seed,
  retry = 0,
  pending,
  fallback = true;
export async function GET() {
  if (Date.now() >= retry) {
    pending ??= fetch("https://cardadvisor.in/data/lounges.json", {
      redirect: "error",
      signal: AbortSignal.timeout(6500),
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const d = await r.json();
        if (
          d.schemaVersion !== 8 ||
          d.license !== "CC BY 4.0" ||
          !/^\d{4}-\d\d-\d\d$/.test(d.asOf) ||
          !(Date.parse(d.asOf) < Date.now() + 86400000) ||
          d.asOf < latest.asOf ||
          d.cardCount !== d.cards.length ||
          d.cardCount < latest.cardCount * 0.85 ||
          d.cardCount > 3000 ||
          d.cards.some((c) => typeof c.cardKey !== "string" || !c.cardKey) ||
          new Set(d.cards.map((c) => c.cardKey)).size !== d.cardCount
        )
          throw Error();
        latest = {
          ...seed,
          asOf: d.asOf,
          cardCount: d.cardCount,
          cards: d.cards.map((c) =>
            Object.fromEntries(
              Object.keys(seed.cards[0]).map((k) => [k, c[k]]),
            ),
          ),
        };
        fallback = false;
      })
      .catch(() => {
        fallback = true;
      })
      .finally(() => {
        pending = null;
        retry = Date.now() + (fallback ? 60000 : 21600000);
      });
    await pending;
  }
  return Response.json(latest, {
    headers: {
      "Cache-Control": fallback
        ? "public, s-maxage=60"
        : "public, s-maxage=3600",
    },
  });
}
