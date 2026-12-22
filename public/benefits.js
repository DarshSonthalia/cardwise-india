// Extra issuer terms, independent of the external rate table. Values for vouchers
// and access are opt-in. Point tiers list incremental, not cumulative, awards.
const sbi = "https://www.sbicard.com/en/personal/credit-cards/";
const hdfc = "https://www.hdfc.bank.in/credit-cards/";
const amex = "https://www.americanexpress.com/in/";
const tiers = (...pairs) =>
  pairs.map(([target, points]) => ({
    period: "year",
    target,
    points,
    name: "Annual bonus",
  }));
const voucher = (name, period, target, max) => ({ name, period, target, max });
export const programs = {
  "icici-coral": {
    url: "https://www.icici.bank.in/personal-banking/cards/credit-card/coral-credit-card",
    items: tiers(
      [200000, 2000],
      ...Array.from({ length: 8 }, (_, i) => [300000 + i * 100000, 1000]),
    ),
  },
  "icici-rubyx": {
    url: "https://www.icici.bank.in/personal-banking/cards/credit-card/rubyx-credit-card",
    items: tiers(
      [300000, 3000],
      ...Array.from({ length: 8 }, (_, i) => [400000 + i * 100000, 1500]),
    ),
  },
  "hdfc-diners-privilege": {
    url: hdfc + "diners-privilege-credit-card",
    items: [voucher("Quarterly voucher", "quarter", 150000, 1500)],
  },
  "rbl-world-safari": {
    url: "https://webassets.rbl.bank.in/document/credit-cards/terms-world-safari-card.pdf",
    items: [
      ...tiers([250000, 10000], [500000, 15000]),
      voucher("Annual voucher", "year", 750000, 10000),
    ],
  },
  "amex-platinum-charge": {
    url: "https://www.americanexpress.com/content/dam/amex/in/benefits/Renewal_Benefit_Page_India.pdf",
    items: [
      {
        ...voucher("Paid renewal voucher", "year", 2000000, 35000),
        renew: true,
      },
    ],
  },
  "amex-platinum-reserve": {
    url: amex + "benefits/platinum-reserve-card/",
    items: [voucher("Monthly voucher", "month", 50000, 1000)],
  },
  "amex-gold": {
    url: amex + "charge-cards/gold-card/",
    count: { minimum: 1000, target: 6 },
    items: [],
  },
  "amex-mrcc": {
    url: amex + "benefits/membership-rewards-card/",
    count: { minimum: 1500, target: 4 },
    items: [
      {
        name: "Enrolled monthly bonus",
        period: "month",
        target: 20000,
        points: 1000,
        enrol: true,
      },
    ],
  },
  "axis-atlas": {
    url: "https://www.axis.bank.in/cards/credit-card/axis-bank-atlas-credit-card",
    items: tiers([300000, 2500], [750000, 2500], [1500000, 5000]),
  },
  "sbi-elite": {
    url: sbi + "sbi-card-elite.html",
    items: tiers(
      [300000, 10000],
      [400000, 10000],
      [500000, 15000],
      [800000, 15000],
    ),
  },
  "sbi-miles": {
    url: sbi + "sbi-card-miles.html",
    items: tiers([500000, 5000]),
  },
  "sbi-miles-elite": {
    url: sbi + "sbi-card-miles-elite.html",
    items: tiers([1200000, 20000]),
  },
  "sbi-miles-prime": {
    url: "https://www.sbicard.com/sbi-card-en/assets/docs/pdf/tnc/sbi-card-miles-prime-tnc.pdf",
    items: tiers([800000, 10000]),
  },
  "sbi-prime": {
    url: sbi + "sbi-card-prime.html",
    items: [
      voucher("Pizza Hut voucher", "quarter", 50000, 1000),
      voucher("Annual voucher", "year", 500000, 7000),
    ],
  },
  "icici-sapphiro": {
    url: "https://www.icici.bank.in/personal-banking/cards/credit-card/sapphiro-card",
    items: tiers(
      [400000, 4000],
      ...Array.from({ length: 8 }, (_, i) => [500000 + i * 100000, 2000]),
    ),
  },
  "icici-emirates-sapphiro": {
    url: "https://www.icici.bank.in/personal-banking/cards/credit-card/emirates-skywards/emirates-sapphiro",
    items: [voucher("Next quarter movie discounts", "quarter", 25000, 3000)],
  },
  "hdfc-regalia-gold": {
    url: hdfc + "regalia-gold-credit-card",
    items: [
      voucher("Quarterly voucher", "quarter", 150000, 1500),
      voucher("First flight voucher", "year", 500000, 5000),
      voucher("Second flight voucher", "year", 750000, 5000),
    ],
  },
  "hdfc-millennia": {
    url: "https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/personal-banking/discover-products/cards/credit-cards/millennia-credit-card/pdf/quarterly-spends-milestone-program.pdf",
    items: [voucher("Voucher or lounge visit", "quarter", 100000, 1000)],
  },
  "hdfc-moneyback-plus": {
    url: "https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/personal-banking/discover-products/cards/credit-cards/moneyback-plus-credit-card/pdf/faqs.pdf",
    items: [voucher("Quarterly voucher", "quarter", 50000, 500)],
  },
};
export function loungeGate(row) {
  if (
    !row ||
    row.spendGate !== "gated" ||
    row.spendGateTiered !== false ||
    row.cardKey === "hdfc-millennia" ||
    !Number.isFinite(row.spendGateAmountRs) ||
    row.spendGateAmountRs <= 0
  )
    return null;
  const timing = {
    "previous-quarter": "Next quarter",
    "same-quarter": "Current quarter",
    "previous-month": "Next month",
  }[row.spendGateWindow];
  if (
    typeof timing !== "string" ||
    !["all", "domestic", "international"].includes(row.spendGateScope)
  )
    return null;
  const label =
    timing +
    " · " +
    (row.spendGateScope === "all" ? "" : row.spendGateScope + " ") +
    "lounge access";
  return {
    ...voucher(
      label,
      row.spendGateWindow === "previous-month" ? "month" : "quarter",
      row.spendGateAmountRs,
      1e7,
    ),
    lounge: true,
  };
}
export function offers(c) {
  const rows = programs[c.key]?.items || [];
  return c.lounge ? [...rows, c.lounge] : rows;
}
export const benefitId = (g) => [g.period, g.target, g.name].join(":");
export function benefits(c, price, waived, p = {}) {
  const items = [];
  for (const g of offers(c)) {
    if ((g.renew && (!p.renew || waived)) || (g.enrol && !p.enrol)) continue;
    const value = g.points
      ? price * g.points
      : Math.min(g.max, p.amounts?.[benefitId(g)] || 0);
    if (value > 0) items.push({ ...g, value });
  }
  for (const g of p.extra || []) {
    if (
      g.target > 0 &&
      g.value > 0 &&
      ["month", "quarter", "year"].includes(g.period)
    )
      items.push({
        name: "Your milestone",
        period: g.period,
        target: g.target,
        value: g.value,
      });
  }
  return items;
}
export function unit(row) {
  const r = row?.rewards.find(
    (r) => r.rewardType !== "CASHBACK" && r.pointValuePaisa > 0,
  );
  return r ? r.pointValuePaisa / 100 : 0;
}
export function valuedRate(row, override) {
  if (row.rewardType === "CASHBACK" || !row.pointValuePaisa || override == null)
    return row.ratePct;
  return (row.ratePct * override * 100) / row.pointValuePaisa;
}
export function countGoal(c, price) {
  const spec = programs[c.key]?.count;
  return spec
    ? {
        ...spec,
        period: "count",
        name: "Monthly purchase bonus",
        value: 1000 * price,
      }
    : null;
}
