// Eligible INR purchases. Threshold amounts are spend, benefits are cash equivalents.
export const rules = {
  "hdfc-diners-black": {
    point: 1,
    url: "https://www.hdfc.bank.in/credit-cards/diners-club-black-metal-edition-credit-card",
  },
  "axis-magnus": {
    point: 0.4,
    url: "https://www.axis.bank.in/cards/credit-card/axis-bank-magnus-credit-card",
  },
  "amex-platinum-travel": {
    point: 0.5,
    url: "https://www.americanexpress.com/in/credit-cards/platinum-travel-credit-card/",
  },
};
export const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export function endOf(period, day = today()) {
  const [y, m] = day.split("-").map(Number);
  return new Date(
    Date.UTC(y, period === "quarter" ? Math.ceil(m / 3) * 3 : m, 0),
  )
    .toISOString()
    .slice(0, 10);
}
export function goals(c, price, waived, taj = 0) {
  const list = [];
  if (c.key === "amex-platinum-travel") {
    list.push({
      name: "Travel points",
      period: "year",
      target: 400000,
      value: 10000 * price,
    });
    if (taj > 0)
      list.push({
        name: "Taj voucher",
        period: "year",
        target: 700000,
        value: Math.min(20000, taj),
      });
  }
  if (c.key === "hdfc-diners-black")
    list.push({
      name: "Diners bonus",
      period: "quarter",
      target: 400000,
      value: 10000 * price,
    });
  if (c.waiver && c.fee && !waived)
    list.push({
      name: "Renewal waiver",
      period: "year",
      target: c.waiver,
      value: round(c.fee * 1.18),
      fee: true,
    });
  return list;
}
// Compare two futures with the same other purchases. Never count a threshold
// already attained or reachable through the user's other committed spending.
export function evaluate(goals, progress, amount, day = today()) {
  let bonus = 0;
  const notes = [];
  for (const g of goals) {
    const p = progress?.[g.period];
    if (!p) continue;
    if (p.end < day) {
      notes.push({ ...g, status: "expired" });
      continue;
    }
    const gap = round(g.target - p.spent);
    if (gap <= 0) continue;
    const status =
      p.future == null
        ? "unknown"
        : p.future >= gap
          ? "covered"
          : round(p.future + amount) < gap
            ? "short"
            : amount >= gap
              ? "unlocked"
              : "projected";
    if (status === "unlocked" || status === "projected") bonus += g.value;
    notes.push({ ...g, status, gap, end: p.end, future: p.future });
  }
  return { bonus: round(bonus), notes };
}
// Use complete blocks within each spending band. Amounts crossing a band
// boundary can differ from the posted issuer calculation by one block.
export function magnus(amount, spent, limit) {
  const low = Math.min(amount, Math.max(0, 150000 - spent));
  const high = Math.min(
    amount - low,
    Math.max(0, 150000 + limit - Math.max(spent, 150000)),
  );
  const extra = amount - low - high;
  return {
    points:
      12 * (Math.floor(low / 200) + Math.floor(extra / 200)) +
      35 * Math.floor(high / 200),
    accelerated: high,
  };
}
export function annualBonus(items, monthly) {
  return items.reduce((sum, g) => {
    const periods = g.period === "month" ? 12 : g.period === "quarter" ? 4 : 1;
    return (
      sum +
      (!g.fee && monthly * (12 / periods) >= g.target ? periods * g.value : 0)
    );
  }, 0);
}
export function advance(progress, amount, day = today(), minimum) {
  const next = structuredClone(progress || {});
  for (const k of ["month", "quarter", "year"]) {
    const p = next[k];
    if (p && p.end >= day) p.spent = round(p.spent + amount);
  }
  if (next.count?.end >= day && amount >= minimum) next.count.spent += 1;
  return next;
}
