import {
  unit,
  benefits,
  offers,
  programs,
  countGoal,
  loungeGate,
  benefitId,
  valuedRate,
} from "./benefits.js";
import {
  rules,
  round,
  today,
  endOf,
  goals,
  evaluate,
  magnus,
  annualBonus,
  advance,
} from "./engine.js";
async function start() {
  const $ = (s) => document.querySelector(s),
    dlg = $("dialog"),
    money = (n) =>
      "₹" +
      n.toLocaleString("en-IN", {
        minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
        maximumFractionDigits: 2,
      }),
    key = "cardwise.in.1";
  const initial = () => ({
    ids: [],
    custom: [],
    budget: [0, 0, 0, 0, 0],
    counts: [1, 1, 1, 1, 1],
    channels: [0, 0, 0, 0, 0],
    usage: {},
    progress: {},
    values: { 0: 1, 2: 0.25 },
    perks: {},
    fees: {},
    sample: false,
  });
  let state = initial(),
    tab = 0,
    amount = 2500,
    category = 0,
    exclude = [],
    profile = {},
    storageError = false;
  try {
    state = JSON.parse(localStorage.getItem(key)) || state;
  } catch {
    storageError = true;
  }
  state.progress ??= {};
  state.counts ??= [1, 1, 1, 1, 1];
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      storageError = true;
    }
    if (storageError)
      $("#toast").textContent =
        "Storage unavailable. Changes may last only this session.";
  }
  const cards = () => [...catalog, ...state.custom],
    get = (id) => cards().find((c) => c.id === id),
    held = () => state.ids.map(get).filter(Boolean);
  const categories = [
    "Online shopping",
    "Flights & hotels online",
    "Food delivery",
    "Dining in person",
    "Groceries in store",
    "PayZapp / SmartBuy shopping",
    "Utility bills",
    "Fuel",
    "Rent",
  ];
  const stale = (c) =>
    c.review ||
    (c.row && ageDays() > 14) ||
    (c.id === 1 && Date.now() - Date.parse(c.checked) > 30 * 86400000);
  function modal(t, content) {
    $("#title").textContent = t;
    $("#detail").innerHTML = content;
    if (!dlg.open) dlg.showModal();
  }
  const links = (c) =>
    c.links
      .map(
        (u, i) =>
          '<a href="' +
          u +
          '" target="_blank" rel="noopener noreferrer">' +
          (u.startsWith("https://cardadvisor.in/")
            ? "CardAdvisor"
            : i
              ? "Source " + (i + 1)
              : "Issuer terms") +
          " ↗</a>",
      )
      .join(" · ");
  function field(label, id, value = "", max = 10000000) {
    return (
      '<label for="' +
      id +
      '">' +
      label +
      '</label><input type="number" min="0" max="' +
      max +
      '" id="' +
      id +
      '" value="' +
      value +
      '" step="any" placeholder="0">'
    );
  }
  function val(id) {
    const el = $("#" + id);
    return Math.max(0, Math.min(+el.max, +el.value || 0));
  }
  function select(label, id, opts, v) {
    return (
      '<label for="' +
      id +
      '">' +
      label +
      '</label><select id="' +
      id +
      '">' +
      opts
        .map(
          (o, i) =>
            '<option value="' +
            i +
            '" ' +
            (v === i ? "selected" : "") +
            ">" +
            o +
            "</option>",
        )
        .join("") +
      "</select>"
    );
  }
  function check(id, label, on = false) {
    return (
      '<label class="check"><input type="checkbox" id="' +
      id +
      '" ' +
      (on ? "checked" : "") +
      ">" +
      label +
      "</label>"
    );
  }
  const info = [
    "5 points per ₹150 on eligible retail. Invite only. Assumes base earn and your selected point value. SmartBuy flight and hotel multipliers require the matching channel.",
    "2.5% online, 1% in store, 5% on eligible PayZapp or SmartBuy shopping above ₹40. Shared ₹400 monthly account cap.",
    "1 point per ₹40 on eligible domestic purchases. No overseas or partner bonuses. Confirm merchant acceptance.",
    "5% online and 1% at point of sale from ₹100. Separate ₹2,000 statement caps. Excludes rail, utilities, insurance, fuel, rent, wallets, education, jewellery, EMI and other restricted codes.",
  ];
  const endpoint = "https://cardadvisor.in/data/cards.json";
  function validate(d, previous) {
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
  const original = catalog,
    seed = await (await fetch("/snapshot.json")).json(),
    cacheKey = "cw.feed.v8";
  const escapeText = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  let feed = seed,
    connection = "Bundled copy",
    syncing = false;
  const ageDays = () =>
    Math.floor((Date.now() - Date.parse(feed.asOf)) / 86400000);
  const credit =
    '<a href="https://cardadvisor.in" target="_blank" rel="noopener">CardAdvisor ↗</a>';
  const ids = ["hdfc-infinia", null, "amex-platinum-charge", "sbi-cashback"];
  let loungeData = await fetch("/lounge-seed.json")
    .then((r) => r.json())
    .catch(() => ({ cards: [] }));
  function toCard(row) {
    const key = row.cardKey,
      index = ids.indexOf(key),
      base = original[index];
    let id = index;
    if (!base) {
      id =
        100 +
        Array.from(key).reduce(
          (n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0,
          0,
        );
    }
    const defaults = row.rewards.filter(
      (r) => !r.merchants && r.category === "DEFAULT",
    );
    const c = {
      ...(base || {
        id,
        type: "Credit",
        a: "#143256",
        b: "#4c95ae",
        name: escapeText(row.name),
      }),
      key,
      fee: row.annualFeeRs,
      joining: row.joiningFeeRs,
      waiver: row.feeWaiverSpendRs || 0,
      status: {
        OPEN: "Open",
        PAUSED: "Applications paused",
        INVITE_ONLY: "Invite only",
      }[row.availability],
      links: [...(base?.links || []), "https://cardadvisor.in/cards/" + key],
      checked: row.lastVerified,
      row,
      review: false,
    };
    if (programs[key]) c.links.unshift(programs[key].url);
    if (Date.now() - Date.parse(loungeData.asOf) < 15 * 86400000)
      c.lounge = loungeGate(loungeData.cards.find((l) => l.cardKey === key));
    if (base) {
      const r = defaults[0],
        online = row.rewards.find(
          (x) => x.category === "ONLINE_SHOPPING" && !x.merchants,
        );
      c.review =
        index === 3
          ? !(r && online && r.monthlyCapRs && online.monthlyCapRs)
          : !r ||
            Math.abs(
              r.ratePct - (base.points * Number(r.pointValuePaisa)) / base.step,
            ) > 0.03 ||
            !r.pointValuePaisa;
      if (index === 0) {
        c.caps = ["TRAVEL", "GROCERY", "UTILITY_BILLS"].map(
          (k) =>
            row.rewards.find(
              (r) =>
                r.category === k &&
                (k !== "TRAVEL" || r.merchants === "HDFC SmartBuy flights"),
            )?.monthlyCapRs,
        );
        if (c.caps.some((v) => !v)) c.review = true;
      }
      if (index === 3 && !c.review) {
        c.rates = [online.ratePct, r.ratePct];
        c.caps = [online.monthlyCapRs, r.monthlyCapRs];
      }
    } else {
      c.buckets = [
        ...new Set(
          row.rewards.filter((r) => !r.merchants).map((r) => r.category),
        ),
      ].sort();
      c.caps = c.buckets.map(
        (k) =>
          row.rewards.find((r) => r.category === k && !r.merchants)
            .monthlyCapRs,
      );
      for (const r of row.rewards)
        if (r.merchants && r.monthlyCapRs && !c.caps.includes(r.monthlyCapRs)) {
          c.caps.push(r.monthlyCapRs);
          c.buckets.push(r.category + " partners");
        }
      c.generic = true;
      c.review = key === "hsbc-live-plus";
    }
    if (rules[key]) c.links.unshift(rules[key].url);
    if (key === "hdfc-diners-black") {
      c.step = 150;
      c.points = 5;
      c.caps = ["TRAVEL", "GROCERY", "UTILITY_BILLS"].map(
        (cat) =>
          row.rewards.find(
            (r) =>
              r.category === cat &&
              (cat !== "TRAVEL" || r.merchants === "HDFC SmartBuy flights"),
          )?.monthlyCapRs,
      );
      if (c.caps.some((v) => !v)) c.review = true;
      const baseLimit = defaults[0]?.monthlyCapRs;
      if (baseLimit) c.caps.push(baseLimit);
      // Older versions stored cash equivalents under unrelated cap indices.
      if (!state.blockVersion) {
        let old = state.usage[c.id];
        if (old) {
          const oldCaps = row.rewards
            .filter((r) => !r.merchants)
            .map((r) => r.category)
            .sort();
          state.usage[c.id] = [
            old[oldCaps.length] || 0,
            old[oldCaps.indexOf("GROCERY")] || 0,
            0,
          ];
          state.dinersNotice = true;
        }
        state.blockVersion = 1;
      }
    }
    return c;
  }
  function install(d) {
    const rows = d.cards.map(toCard);
    if (new Set(rows.map((c) => c.id)).size !== rows.length)
      throw Error("Duplicate ID");
    catalog = [
      ...original.map((c, i) =>
        i === 1 ? c : rows.find((x) => x.id === i) || { ...c, review: true },
      ),
      ...rows.filter((c) => c.generic),
    ];
    feed = d;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved) install(validate(saved, seed));
    else install(seed);
  } catch {
    install(seed);
  }
  const channels = [
    ["Other online retailer", "Amazon India · Prime eligible", "Flipkart"],
    ["Direct online booking", "SmartBuy flights", "SmartBuy hotels"],
    ["Other delivery app", "Swiggy", "Zomato"],
    ["Restaurant directly", "Swiggy Dineout"],
    ["Supermarket checkout"],
    ["Eligible PayZapp / SmartBuy retail"],
    ["Biller directly", "Google Pay · eligible Android bill"],
    ["Fuel station"],
    ["Rent payment"],
  ];
  let channel = 0;
  state.channels ??= [0, 0, 0, 0, 0];
  function channelField(k, v, id) {
    return channels[k].length > 1
      ? select(
          state.sample
            ? "Sample merchant · change to compare"
            : "Merchant or booking channel",
          id,
          channels[k],
          v,
        )
      : "";
  }
  function scoped(c, r, k, m) {
    if (!r.merchants) return false;
    const t = r.merchants;
    if (/excludes|chosen |non-plus|selected pack/i.test(t)) return false;
    if (k === 1 && m)
      return (
        r.category === "TRAVEL" &&
        /^HDFC SmartBuy /i.test(t) &&
        (m === 1 ? /flights/i : /hotels/i).test(t)
      );
    if (k === 6 && m)
      return (
        c.key === "axis-ace" &&
        r.category === "UTILITY_BILLS" &&
        t === "Google Pay"
      );
    if (k === 3)
      return (
        r.category === "DINING" &&
        (m ? /Swiggy.*Dineout/i.test(t) : /restaurant dining/i.test(t))
      );
    if (!m) return false;
    if (k === 0 && r.category === "ONLINE_SHOPPING")
      return (m === 1 ? /\bAmazon\b/i : /\bFlipkart\b/i).test(t);
    if (k === 2 && ["DINING", "ONLINE_SHOPPING"].includes(r.category))
      return (m === 1 ? /\bSwiggy\b/i : /\bZomato\b/i).test(t);
    return false;
  }
  function estimated(c, x, k, used, m) {
    const kind = [
      "ONLINE_SHOPPING",
      "TRAVEL",
      "DEFAULT",
      "DINING",
      "GROCERY",
      "ONLINE_SHOPPING",
      "UTILITY_BILLS",
      "FUEL",
      "RENT",
    ][k];
    const rows = c.row.rewards,
      special = rows.filter((r) => scoped(c, r, k, m));
    const plain = (cat) =>
      rows.filter((r) => !r.merchants && r.category === cat);
    const matches = special.length
      ? special
      : plain(kind).length
        ? plain(kind)
        : k >= 6
          ? []
          : plain("DEFAULT");
    if (matches.length !== 1) return null;
    const r = matches[0],
      slot = r.monthlyCapRs ? c.caps.indexOf(r.monthlyCapRs) : 0,
      left =
        r.monthlyCapRs === null
          ? Infinity
          : Math.max(0, r.monthlyCapRs - (used[slot] || 0));
    const minimum = ["hdfc-swiggy", "hdfc-swiggy-blck"].includes(c.key)
      ? r.ratePct === 10
        ? 249
        : 100
      : 0;
    const n =
      x < minimum
        ? 0
        : Math.floor(Math.min((x * r.ratePct) / 100, left) * 100 + 0.000001) /
          100;
    const scale = r.ratePct ? valuedRate(r, state.values[c.id]) / r.ratePct : 1;
    const basis = r.merchants
      ? channels[k][m]
      : r.category === "DEFAULT"
        ? "base rate"
        : r.category.toLowerCase().replaceAll("_", " ");
    return {
      n: round(n * scale),
      scale,
      earned: n,
      slot: r.monthlyCapRs ? slot : -1,
      why:
        round(r.ratePct * scale) +
        "% " +
        basis +
        " estimate" +
        (x < minimum
          ? " · minimum " + money(minimum)
          : left === Infinity
            ? ""
            : " · " + money(left) + " cap left"),
    };
  }
  function badge() {
    $("#data").innerHTML = "<i></i> India · INR" + (ageDays() > 14 ? " ⚠" : "");
    $("#data").className = ageDays() > 14 ? "old" : "";
    $("#data").onclick = sources;
    $("#credit").innerHTML =
      feed.cardCount +
      " credit cards via " +
      credit +
      " · " +
      connection +
      ' · <button style="display:inline" onclick="sources()">Data details</button>';
  }
  async function sync() {
    if (syncing) return;
    syncing = true;
    fetch("/api/v1/lounges", { signal: AbortSignal.timeout(9000) })
      .then((r) => r.json())
      .then((d) => {
        if (d.asOf > loungeData.asOf && Array.isArray(d.cards)) {
          loungeData = d;
          const refresh = () => {
            install(feed);
            go(tab);
          };
          if (dlg.open) dlg.addEventListener("close", refresh, { once: true });
          else if (!document.querySelector("input:focus,select:focus"))
            refresh();
        }
      })
      .catch(() => {});
    try {
      const res = await fetch(
        location.protocol === "file:" ? endpoint : "/api/v1/cards",
        {
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!res.ok) throw Error();
      const d = validate(await res.json(), feed),
        changed =
          d.asOf !== feed.asOf ||
          JSON.stringify(d.cards) !== JSON.stringify(feed.cards);
      install(d);
      connection =
        res.headers.get("X-Cardwise-Cache") === "fallback"
          ? "Server fallback"
          : "Feed checked";
      try {
        localStorage.setItem(cacheKey, JSON.stringify(d));
      } catch {}
      if (changed || ageDays() > 14) {
        dlg.close();
        go(tab);
      }
    } catch (err) {
      console.warn(err.message);
      connection =
        location.protocol === "file:"
          ? "Saved copy · run Start Cardwise for live updates"
          : "Saved copy · refresh failed";
    } finally {
      syncing = false;
      badge();
      if (dlg.open && $("#syncNow")) sources();
    }
  }
  function sources() {
    modal(
      "Data & coverage",
      "<p>" +
        credit +
        " · " +
        feed.cardCount +
        " credit cards · " +
        feed.asOf +
        "<br>" +
        connection +
        ' · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p><button class="primary" id="syncNow" onclick="sync()">' +
        (syncing ? "Checking…" : "Refresh now") +
        '</button><p>Adapted from the <a href="' +
        endpoint +
        '">India Credit Card Facts dataset</a>. Snapshot date is the provider’s publication date. A card edit date does not establish issuer verification. Credit recommendations stop after 14 days without a fresh snapshot.</p><p>HSBC Live+ is held for a cap discrepancy. On imported cards, equal cap amounts are conservatively treated as shared. Selected merchants use matching feed rows. Otherwise estimates use category or base rates. Merchant and portal offers, excluded merchant codes, shared caps across categories, and rounding can differ. Unspecified delivery uses the base rate unless a local rule applies.</p><p>Point and mile values are editable. Lounge thresholds come from the CardAdvisor lounge dataset under the same license. Only supported thresholds with known periods are shown. See Edit card for the issuer terms behind local rules. Local block sizes, SBI minimum purchase and detailed screens are from 22 Dec 2026. Millennia debit is a static issuer snapshot, excluded after 30 days. Custom cards are user-maintained.</p>' +
        catalog
          .slice(0, 4)
          .map(
            (c) =>
              '<div class="list"><b>' +
              c.name +
              "</b><p>" +
              info[c.id] +
              "</p>" +
              links(c) +
              "</div>",
          )
          .join(""),
    );
  }
  function add() {
    if (state.sample) {
      personal();
      return;
    }
    modal(
      "Add a card",
      "<p>Search " +
        feed.cardCount +
        ' credit cards and one debit card. No card number needed.</p><label for="search">Card or bank</label><input id="search" placeholder="Try Axis, Infinia or Platinum">' +
        (state.custom.length < 2
          ? '<button class="link" onclick="custom()">＋ Custom cashback card</button>'
          : "") +
        '<div id="hits"></div>',
    );
    function search() {
      const tokens = $("#search").value.toLowerCase().trim().split(/\s+/);
      const results = catalog.filter(
        (c) =>
          !state.ids.includes(c.id) &&
          tokens.every((t) =>
            (
              c.name +
              " " +
              (c.key || "") +
              " " +
              c.type +
              " " +
              (c.row?.name || "")
            )
              .toLowerCase()
              .includes(t),
          ),
      );
      $("#hits").innerHTML =
        "<p>" +
        results.length +
        " matches · " +
        credit +
        "</p>" +
        results
          .slice(0, 40)
          .map(
            (c) =>
              '<div class="list row"><div><b>' +
              c.name +
              "</b><p>" +
              c.type +
              " · " +
              c.status +
              '</p></div><button class="link" onclick="attach(' +
              c.id +
              ')">＋ Add</button></div>',
          )
          .join("") +
        (results.length > 40
          ? "<p>Showing 40. Type more to narrow the list.</p>"
          : "");
    }
    $("#search").oninput = search;
    search();
    $("#search").focus();
  }
  function summary(c) {
    if (c.key === "amex-platinum-charge")
      return "1 point per ₹40. Eligible net spending of ₹20 lakh in a membership year and payment of the renewal fee can unlock a voucher worth up to ₹35,000. Set your own value below.";

    if (c.key === "hdfc-swiggy")
      return "10% on eligible Swiggy orders from ₹249. Monthly cashback is capped at ₹1,500 for this category.";
    if (c.key === "hdfc-diners-black")
      return "5 points per ₹150. Earn 10,000 bonus points at ₹4 lakh of qualifying spend per calendar quarter.";
    if (c.key === "axis-magnus")
      return "12 points per ₹200, increasing to 35 per ₹200 on eligible spend above ₹1.5 lakh in a calendar month. Enter progress and your limit to activate tier estimates.";
    if (c.key === "amex-platinum-travel")
      return "1 point per ₹50. Earn 10,000 points at ₹4 lakh in the membership year. Set your own voucher value for ₹7 lakh.";
    if (!c.generic) return info[c.id] || "Custom cashback rates";
    return (
      c.row.rewards
        .filter((r) => !r.merchants)
        .map(
          (r) =>
            escapeText(r.category.toLowerCase().replaceAll("_", " ")) +
            " " +
            r.ratePct +
            "%",
        )
        .slice(0, 6)
        .join(" · ") || "No unscoped rates available"
    );
  }

  const point = (c) => state.values[c.id] ?? rules[c.key]?.point ?? unit(c.row);
  const targets = (c) => {
    const p = state.progress[c.id] || {};
    return [
      ...goals(c, point(c), state.fees[c.id], p.taj),
      ...benefits(c, point(c), state.fees[c.id], p),
    ];
  };
  const labels = {
    year: "Membership year",
    quarter: "Calendar quarter",
    month: "Calendar month",
  };
  function progressFields(c) {
    const p = state.progress[c.id] || {},
      count = countGoal(c, point(c));
    const active = new Set([...targets(c), ...offers(c)].map((g) => g.period));
    if (c.key === "axis-magnus") active.add("month");
    if (c.waiver || c.key === "amex-platinum-travel") active.add("year");
    for (const k of Object.keys(labels)) if (p[k]) active.add(k);
    const extra = p.extra || [];
    const summary = goals(c, point(c), false, p.taj)
      .map((g) => g.name + " at " + money(g.target))
      .join(" · ");
    const flagged = c.row?.perks?.some((r) => r.perkType === "MILESTONE_BONUS");
    const auto = offers(c);
    const hints =
      flagged &&
      !programs[c.key] &&
      !["amex-platinum-travel", "hdfc-diners-black"].includes(c.key)
        ? "<p>The catalog lists a milestone without payout terms. Add its verified terms below if separate from any benefits shown.</p>"
        : "";
    const rows = Object.keys(labels)
      .map((k) => {
        const v = p[k],
          expired = v?.end < today();
        return (
          '<div class="period" id="period-' +
          k +
          '" data-active="' +
          active.has(k) +
          '" ' +
          (!active.has(k) ? "hidden" : "") +
          "><b>" +
          labels[k] +
          "</b> " +
          (expired ? " · expired, update totals" : "") +
          (k === "year"
            ? '<label for="until">Last eligible date</label><input id="until" type="date" min="' +
              today() +
              '" value="' +
              ((!expired && v?.end) || "") +
              '">'
            : " · through " + endOf(k)) +
          field(
            "Spent so far (₹)",
            k + "Spent",
            expired ? "" : (v?.spent ?? ""),
            1e9,
          ) +
          field(
            "Other planned spend before reset (₹)",
            k + "Future",
            expired ? "" : (v?.future ?? ""),
            1e9,
          ) +
          (k === "month" && c.key === "axis-magnus"
            ? field(
                "Assigned credit limit (₹) for Magnus tier",
                "limit",
                p.limit || "",
                1e9,
              )
            : "") +
          auto
            .map((g, i) => {
              if (g.period !== k) return "";
              const id = benefitId(g);
              return (
                '<div class="benefit"><b>' +
                g.name +
                " · " +
                money(g.target) +
                "</b>" +
                (g.renew
                  ? check(
                      "renew",
                      "I plan to pay the renewal fee even without the voucher",
                      p.renew,
                    )
                  : "") +
                (g.enrol
                  ? check("enrol", "Enrolled for monthly spend bonus", p.enrol)
                  : "") +
                (g.points
                  ? "<p>" +
                    g.points.toLocaleString("en-IN") +
                    " points or miles per qualifying period</p>"
                  : field(
                      "Your value for this period (₹)" +
                        (g.lounge ? "" : " · max " + money(g.max)),
                      "benefit" + i,
                      p.amounts?.[id] || 0,
                      g.max,
                    )) +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("");
    const cnt = p.count?.end >= today() ? p.count : {};
    return (
      '<details class="goals" open><summary>Spend progress · optional</summary><p>' +
      summary +
      "</p>" +
      hints +
      "<p>Use qualifying spend only. Enter other planned spending without this purchase, or 0 if none. A blank forecast excludes the bonus. Value unused benefits at ₹0.</p>" +
      (c.lounge
        ? '<p>Confirm the lounge window with your issuer. Use the value of visits you expect to use per period. <a href="https://cardadvisor.in/data" target="_blank" rel="noopener">CardAdvisor ↗</a></p>'
        : "") +
      '<div id="extras"></div><button type="button" id="addGoal">＋ Add a spend milestone</button><p>Use the extra value earned at each threshold. Do not repeat listed benefits or annual perks.</p>' +
      (count
        ? '<div class="period"><b>Monthly purchase bonus</b><p>' +
          count.target +
          " eligible purchases of at least " +
          money(count.minimum) +
          " each earn a total bonus of 1,000 points.</p>" +
          field(
            "Qualifying purchases this month",
            "doneCount",
            cnt.spent ?? "",
            100000,
          ) +
          field(
            "Other qualifying purchases planned",
            "futureCount",
            cnt.future ?? "",
            100000,
          ) +
          "</div>"
        : "") +
      rows +
      (c.key === "amex-platinum-travel"
        ? field(
            "Your value of the ₹7 lakh Taj voucher (₹)",
            "taj",
            p.taj || 0,
            20000,
          )
        : "") +
      "</details>"
    );
  }
  function bindGoals(c) {
    const box = $("#extras");
    function update() {
      const used = [...box.querySelectorAll("select")].map((s) => s.value);
      for (const k in labels) {
        const section = $("#period-" + k);
        section.hidden = section.dataset.active !== "true" && !used.includes(k);
      }
    }
    let seq = 0;
    function create(g = {}) {
      const el = document.createElement("div"),
        i = seq++;
      el.className = "customGoal";
      el.innerHTML =
        '<label for="repeat' +
        i +
        '">Reward period</label><select id="repeat' +
        i +
        '">' +
        Object.entries(labels)
          .map(([k, l]) => '<option value="' + k + '">' + l + "</option>")
          .join("") +
        "</select>" +
        field("Spend threshold (₹)", "threshold" + i, g.target ?? "", 1e9) +
        field("Additional reward value (₹)", "worth" + i, g.value ?? "", 1e8) +
        '<button type="button">Remove milestone</button>';
      el.querySelector("select").value = g.period || "year";
      el.querySelector("select").onchange = update;
      for (const input of el.querySelectorAll("input")) {
        input.required = true;
        input.min = "0.01";
      }
      el.querySelector("button").onclick = () => {
        el.remove();
        update();
      };
      box.append(el);
      update();
    }
    for (const g of state.progress[c.id]?.extra || []) create(g);
    $("#addGoal").onclick = () => {
      create();
      box.lastChild.querySelector("select").focus();
    };
    if ($("#renew"))
      $("#waived").onchange = () => {
        if ($("#waived").checked) $("#renew").checked = false;
      };
  }
  function readProgress(c) {
    const p = { extra: [], amounts: {} };
    function fail(f, msg) {
      f.closest("details").open = true;
      f.setCustomValidity(msg);
      f.reportValidity();
      f.setCustomValidity("");
      return null;
    }
    const seen = new Set();
    for (const g of document.querySelectorAll(".customGoal")) {
      const period = g.querySelector("select").value,
        [a, b] = g.querySelectorAll("input");
      const id = period + ":" + a.valueAsNumber;
      if (seen.has(id))
        return fail(a, "Combine rewards for the same spend threshold.");
      seen.add(id);
      p.extra.push({ period, target: +a.value, value: +b.value });
    }
    if ($("#renew")?.checked && $("#waived").checked)
      return fail($("#renew"), "This benefit requires paying the renewal fee.");
    p.renew = !!$("#renew")?.checked;
    p.enrol = !!$("#enrol")?.checked;
    offers(c).forEach((g, i) => {
      if (!g.points) p.amounts[benefitId(g)] = val("benefit" + i);
    });
    for (const k in labels) {
      if ($("#period-" + k).hidden) continue;
      const f = $("#" + k + "Spent"),
        other = $("#" + k + "Future");
      if (f.value === "") {
        if (other.value || (k === "year" && $("#until").value))
          return fail(f, "Enter spend so far, including zero.");
        continue;
      }
      if (k === "year" && !$("#until").value)
        return fail($("#until"), "Enter the last eligible date.");
      p[k] = {
        spent: val(f.id),
        end: k === "year" ? $("#until").value : endOf(k),
        future: other.value ? val(other.id) : null,
      };
    }
    if ($("#doneCount")) {
      const f = $("#doneCount"),
        other = $("#futureCount");
      if (!Number.isInteger(+f.value) || !Number.isInteger(+other.value))
        return fail(f, "Counts must be whole numbers.");
      if (!f.value && other.value) return fail(f, "Enter the count so far.");
      if (f.value)
        p.count = {
          spent: +f.value,
          future: other.value ? +other.value : null,
          end: endOf("month"),
        };
    }
    if ($("#limit")) p.limit = val("limit");
    if ($("#taj")) p.taj = val("taj");
    return p;
  }

  function progressLine(c) {
    const p = state.progress[c.id];
    const parts = targets(c).map((g) => {
      const t = p?.[g.period];
      if (!t) return "";
      if (t.end < today()) return g.name + " · update expired totals";
      return (
        g.name +
        " · " +
        (t.spent >= g.target
          ? "reached"
          : money(g.target - t.spent) + " to go") +
        " · " +
        t.end
      );
    });
    if (p?.count && p.count.end >= today())
      parts.push(p.count.spent + " qualifying purchases this month");
    if (p?.month)
      parts.push(
        p.month.end < today()
          ? "Update monthly spend"
          : money(p.month.spent) + " spent this month",
      );
    return parts
      .filter(Boolean)
      .map((t) => '<small class="progress">' + t + "</small>")
      .join("");
  }
  function explain(t) {
    const label = t.name + " · ";
    if (t.status === "expired") return label + "period ended, update totals";
    if (t.status === "covered")
      return label + "already covered by planned spend";
    if (t.status === "unknown")
      return label + money(t.gap) + " left · add forecast to include";
    if (t.status === "short")
      return (
        label +
        money(round(t.gap - t.future - amount)) +
        " still needed after planned spend"
      );
    return (
      label +
      "+" +
      money(t.value) +
      (t.status === "projected"
        ? " with " + money(t.future) + " planned"
        : " unlocked by this purchase") +
      " by " +
      t.end
    );
  }
  let directOnly = false;
  function quote(c) {
    const r = reward(c, amount, category, state.usage[c.id], channel);
    if (!r) return null;
    if (directOnly) return { ...r, immediate: r.n, n: round(r.n), bonus: 0 };
    const { bonus, notes } = evaluate(
      targets(c),
      state.progress[c.id],
      category < 5 ? amount : 0,
    );
    const included = category < 5 ? notes : [];
    const goal = countGoal(c, point(c));
    const counts =
      goal && category < 5 && amount >= goal.minimum
        ? evaluate([goal], state.progress[c.id], 1)
        : { bonus: 0, notes: [] };
    const total = round(bonus + counts.bonus);
    const reason = counts.notes
      .map(
        (n) =>
          "<br>Monthly purchase bonus · " +
          (counts.bonus
            ? "+" + money(counts.bonus)
            : n.status === "unknown"
              ? "enter forecast"
              : n.status === "covered"
                ? "covered by other purchases"
                : n.status === "expired"
                  ? "update totals"
                  : "threshold not reached"),
      )
      .join("");

    return {
      ...r,
      immediate: r.n,
      n: round(r.n + total),
      bonus: total,
      why: r.why + reason + included.map((g) => "<br>" + explain(g)).join(""),
    };
  }

  function reward(c, x, k, used = [], m = 0, planning = false) {
    if (stale(c)) return null;
    if (
      k < 5 &&
      (c.key === "axis-magnus" || c.key === "amex-platinum-travel")
    ) {
      const p = state.progress[c.id];
      const axis = c.key === "axis-magnus";
      const active = !planning && p?.month?.end >= today() && p.limit > 0;
      const { points, accelerated } = axis
        ? magnus(x, active ? p.month.spent : 0, active ? p.limit : 0)
        : { points: Math.floor(x / 50), accelerated: 0 };
      return {
        n: round(points * point(c)),
        earned: 0,
        slot: -1,
        why:
          points +
          " pts × " +
          money(point(c)) +
          (accelerated
            ? " · " + money(accelerated) + " in Magnus tier"
            : axis && !active
              ? " · base only"
              : ""),
      };
    }
    if (c.generic && !c.step) return estimated(c, x, k, used, m);
    const online = k !== 3 && k !== 4,
      slot = c.id === 3 && !online ? 1 : 0;
    if (k >= 6 && c.id === 3)
      return { n: 0, earned: 0, slot: -1, why: "Excluded from SBI cashback" };
    if (k >= 6 && !((c.id === 0 || c.key === "hdfc-diners-black") && k === 6))
      return null;
    if (c.step) {
      const base = Math.floor(x / c.step) * c.points,
        v = point(c);
      let pts = base,
        earned = 0,
        bucket = -1,
        why = c.points + " pts per ₹" + c.step;
      if ((c.id === 0 || c.key === "hdfc-diners-black") && k === 1 && m) {
        const row = c.row.rewards.find((r) => scoped(c, r, k, m));
        if (!row) return null;
        const multiple = Math.round((row.ratePct * c.step) / (100 * c.points));
        bucket = 0;
        const left = Math.max(0, c.caps[0] - (used[0] || 0));
        earned = Math.min(left, base * (multiple - 1));
        pts += earned;
        why =
          channels[k][m] +
          " · " +
          multiple +
          "× estimate · " +
          left +
          " bonus pts left";
      } else if (
        (c.id === 0 || c.key === "hdfc-diners-black") &&
        (k === 4 || k === 6)
      ) {
        bucket = k === 4 ? 1 : 2;
        pts = earned = Math.min(
          base,
          Math.max(0, c.caps[bucket] - (used[bucket] || 0)),
        );
        why += " · " + (k === 4 ? "grocery" : "utility") + " cap applied";
      }
      if (bucket === -1 && c.key === "hdfc-diners-black" && c.caps[3]) {
        bucket = 3;
        pts = earned = Math.min(base, Math.max(0, c.caps[3] - (used[3] || 0)));
      }
      return {
        n: pts * v,
        why: why + " · " + pts + " pts × " + money(v) + " assumed",
        slot: bucket,
        earned,
      };
    }
    const rate =
        c.overrides?.[k] ?? c.rates[k === 5 && c.id === 1 ? 2 : online ? 0 : 1],
      cap = c.caps[slot] || Infinity,
      remaining = Math.max(0, cap - (used[slot] || 0));
    const n =
      x < c.minimum ? 0 : Math.min(remaining, Math.floor((x * rate) / 100));
    return {
      n,
      earned: n,
      slot,
      why:
        rate +
        "% " +
        (k === 5 && c.id === 1 ? "partner" : online ? "online" : "in store") +
        (x < c.minimum
          ? " · minimum " + money(c.minimum)
          : cap < Infinity
            ? " · " + money(remaining) + " cap left"
            : "") +
        (c.id === 4 || c.id === 5 ? " · custom" : ""),
    };
  }
  function plastic(c) {
    const [issuer, product, a, b] = {
      "hdfc-swiggy": ["HDFC BANK", "Swiggy", "#a33415", "#ff8128"],
    }[c.key] ||
      {
        0: ["HDFC BANK", "INFINIA", "#0c1424", "#49536b"],
        1: ["HDFC BANK", "MILLENNIA", "#023384", "#008ad4"],
        2: ["AMERICAN EXPRESS", "PLATINUM", "#586169", "#c3ccd0"],
        3: ["SBI card", "CASHBACK", "#291467", "#7944ca"],
      }[c.id] || [
        escapeText(c.row?.issuer || "CARDWISE"),
        c.name.split(" ").slice(0, 2).join(" "),
        c.a,
        c.b,
      ];
    const curves = Array.from(
      { length: 44 },
      (_, i) =>
        '<ellipse cx="250" cy="110" rx="' +
        (88 + i * 1.56) +
        '" ry="' +
        (42 + i * 0.8) +
        '" transform="rotate(' +
        (i * 2.2 + (c.id % 140)) +
        ' 250 110)"/>',
    ).join("");
    return (
      '<div class="plastic" aria-hidden="true" style="--a:' +
      a +
      ";--b:" +
      b +
      '"><svg viewBox="0 0 340 212"><g fill="none" stroke="white" opacity=".29" stroke-width=".75">' +
      curves +
      '</g><text x="23" y="40" font-weight="800" font-size="19" fill="white">' +
      issuer +
      '</text><g transform="translate(24 83)"><rect width="43" height="34" rx="6" fill="#e5cea3"/><path stroke="#90774e" stroke-width="1.3" fill="none" d="M0 11h13v12H0m43-12H30v12h13M13 11 8 0m22 11 5-11M13 23 8 34m22-11 5 11"/><path d="M53 12q4 5 0 10m4-14q6 9 0 18m5-22q8 13 0 26" fill="none" stroke="white" stroke-width="2"/></g><text x="23" y="182" font-size="16" letter-spacing="2" font-weight="700" fill="white">' +
      product +
      '</text><text x="316" y="183" text-anchor="end" fill="white" font-size="13" font-weight="700">' +
      c.type.toUpperCase() +
      "</text></svg></div>"
    );
  }
  function tile(c, r, tag, act = "Edit card", fn = "edit(" + c.id + ")") {
    return (
      "<article>" +
      plastic(c) +
      "<div><h3>" +
      c.name +
      "</h3><p>" +
      c.type +
      " · " +
      (stale(c) ? "Review needed" : c.status) +
      '</p><div class="pitch">' +
      r.why +
      '</div></div><div class="value"><strong>' +
      r.value +
      "</strong><small>" +
      r.label +
      '</small><button onclick="' +
      fn +
      '">' +
      act +
      " →</button></div></article>"
    );
  }
  function picker() {
    $("#view").innerHTML =
      '<div class="layout purchase"><aside><h2>Purchase details</h2>' +
      field("Purchase amount", "amount", amount).replace(
        "<input",
        '<div class="amount"><span>₹</span><input',
      ) +
      "</div>" +
      select("Purchase type", "cat", categories, category) +
      '<div id="channelBox">' +
      channelField(category, channel, "merchant") +
      '</div><div class="mini"><button onclick="example(0,0)">Shopping</button><button onclick="example(1,1)">SmartBuy flight</button><button onclick="example(2,1)">Swiggy</button></div>' +
      check("directOnly", "Compare direct rewards only", directOnly) +
      "<details><summary>Accepted cards</summary>" +
      held()
        .map((c) => check("accept" + c.id, c.name, !exclude.includes(c.id)))
        .join("") +
      '</details><p class="note">For eligible domestic purchases. Exclude EMI, vouchers and special bank offers.</p><button class="link" onclick="go(2)">Manage wallet →</button></aside><section id="results" aria-live="polite"></section></div>';
    $("#directOnly").onchange = (e) => {
      directOnly = e.target.checked;
      pick();
    };
    $("#amount").oninput = () => {
      amount = val("amount");
      pick();
    };
    $("#cat").onchange = () => {
      const k = +$("#cat").value;
      example(k, state.sample && (k === 1 || k === 2) ? 1 : 0);
    };
    $("#channelBox").onchange = (e) => {
      channel = +e.target.value;
      pick();
    };
    held().forEach(
      (c) =>
        ($("#accept" + c.id).onchange = () => {
          exclude = held()
            .filter((a) => !$("#accept" + a.id).checked)
            .map((a) => a.id);
          pick();
        }),
    );
    pick();
  }
  function example(k, m) {
    category = k;
    channel = m;
    $("#cat").value = k;
    $("#channelBox").innerHTML = channelField(k, m, "merchant");
    pick();
  }
  function pick() {
    const list = held()
      .filter((c) => !exclude.includes(c.id))
      .map((c) => [c, quote(c)])
      .sort((a, b) => (b[1]?.n ?? -1) - (a[1]?.n ?? -1));
    const target = $("#results"),
      best = list[0]?.[1]?.n || 0,
      second = list[1]?.[1]?.n;
    const title =
      '<div class="row"><h2>Wallet comparison</h2><button onclick="add()">＋ Add card</button></div>';
    if (!held().length) {
      target.innerHTML =
        '<div class="empty"><h2>Which cards do you carry?</h2><p>Add a card by name to compare rewards. No account details required.</p><button class="primary" onclick="add()">Add a card</button><button onclick="sample()">Explore a sample wallet →</button></div>';
      return;
    }
    if (!amount || !$("#amount").validity.valid || !list.length) {
      target.innerHTML =
        '<div class="empty">' +
        (!list.length
          ? "Select a card accepted here."
          : "Enter a purchase amount up to ₹1 crore.") +
        "</div>";
      return;
    }
    const [c, r] = list[0],
      tie = best === second;
    const canRecord = (a, x) => x && (category < 5 || x.earned > 0);
    const featured = best
      ? '<section class="hero"><div class="copy"><div class="kicker"><i></i>' +
        (tie ? "Tied for best" : "Best match") +
        "</div><h2>" +
        c.name +
        '</h2><div class="figure">' +
        money(best) +
        "</div><p>" +
        (r.bonus
          ? money(r.immediate) +
            " rewards + " +
            money(r.bonus) +
            " conditional value"
          : "Estimated rewards · " +
            Number(((best / amount) * 100).toFixed(2)) +
            "% return") +
        '</p><div class="advantage">' +
        (tie
          ? "Same return as " + list[1][0].name
          : second != null
            ? money(best - second) + " more than " + list[1][0].name
            : "Only confirmed reward") +
        "</div></div>" +
        plastic(c) +
        "</section>"
      : '<div class="box">No positive reward confirmed. A dash means we lack a supported rate.</div>';
    target.innerHTML =
      featured +
      decision(list) +
      '<section class="ranking">' +
      title +
      list
        .map(
          ([a, x]) =>
            '<div class="entry"><button class="cardInfo" onclick="edit(' +
            a.id +
            ')">' +
            plastic(a) +
            "<span><b>" +
            a.name +
            "</b><small>" +
            (x?.why ||
              (stale(a)
                ? "Terms need review"
                : "No confirmed rate for this purchase")) +
            '</small></span></button><div class="value"><strong>' +
            (x ? money(x.n) : "—") +
            "</strong>" +
            (canRecord(a, x)
              ? '<button onclick="record(' + a.id + ')">Record</button>'
              : '<button onclick="edit(' + a.id + ')">Details</button>') +
            "</div></div>",
        )
        .join("") +
      '</section><p class="note">Record only completed purchases. Ordinary retail updates tracked spend. Other categories update caps only. Tap a card to set progress and point values.</p>';
  }
  function decision(list) {
    const [card, r] = list[0];
    if (!r) return "";
    const alt = list
      .slice(1)
      .filter(([, x]) => x)
      .sort((a, b) => b[1].immediate - a[1].immediate)[0];
    const extra =
      r.bonus && alt && alt[1].immediate > r.immediate
        ? "Without the milestone or waiver, " +
          alt[0].name +
          " earns " +
          money(alt[1].immediate - r.immediate) +
          " more immediately."
        : "";
    if (!r.bonus) return "";
    return (
      '<div class="box rationale"><b>Why this card?</b><p>' +
      r.why +
      "</p><p>" +
      extra +
      " This assumes the purchase qualifies and your other spending stays as entered.</p></div>"
    );
  }
  function record(id) {
    const c = get(id),
      r = quote(c);
    if (!r) return;
    const before = structuredClone(state);
    if (r.slot >= 0 && r.earned) {
      const u = (state.usage[id] ??= []);
      u[r.slot] = (u[r.slot] || 0) + r.earned;
    }
    const p = state.progress[id] || {};
    const tracked =
      category < 5 &&
      ["year", "quarter", "month", "count"].some((k) => p[k]?.end >= today());
    if (tracked)
      state.progress[id] = advance(
        p,
        amount,
        today(),
        countGoal(c, point(c))?.minimum,
      );
    const entry = {
      id,
      amount,
      category,
      channel,
      date: today(),
      reward: r.immediate,
    };
    state.recent = [entry, ...(state.recent || [])].slice(0, 30);
    save();
    pick();
    modal(
      "Purchase recorded",
      "<p>" +
        money(amount) +
        " on " +
        c.name +
        " · " +
        money(r.immediate) +
        " estimated direct rewards.</p>" +
        (tracked
          ? "<p>Eligible spend updated. Other planned spend is unchanged. Adjust it if this purchase was part of your forecast.</p>"
          : "<p>No active spend period updated.</p>") +
        '<p>Saved on this device only. No payment was made.</p><button class="primary" id="undo">Undo</button>',
    );
    $("#undo").onclick = () => {
      state = before;
      save();
      pick();
      dlg.close();
    };
  }
  function sample() {
    state = initial();
    state.sample = true;
    state.ids = [
      0,
      1,
      3,
      ...catalog.filter((c) => c.key === "hdfc-swiggy").map((c) => c.id),
    ];
    state.channels = [0, 1, 1, 0, 0];
    category = channel = 0;
    exclude = [];
    state.budget = [12000, 18000, 4000, 3500, 6000];
    save();
    go(tab);
  }
  function attach(id) {
    if (!state.ids.includes(id)) state.ids.push(id);
    dlg.close();
    save();
    go(tab);
  }
  function custom() {
    modal(
      "Custom cashback card",
      '<p>For flat cashback rates only. Use a nickname without digits.</p><label for="nickname">Nickname</label><input id="nickname" maxlength="18" placeholder="My bank">' +
        select("Type", "type", ["Credit", "Debit"], 0) +
        field("Online %", "on", 1, 100) +
        field("In store %", "off", 1, 100) +
        "<details><summary>Category rates (optional)</summary>" +
        categories
          .slice(0, 5)
          .map((n, i) => field(n + " %", "override" + i, "", 100))
          .join("") +
        "</details>" +
        field("Monthly cashback cap (₹, 0 for none)", "cap", 0) +
        field("Annual fee before tax (₹)", "fee", 0) +
        '<p id="err"></p><button class="primary" id="create">Save card</button>',
    );
    $("#create").onclick = () => {
      let name = $("#nickname").value.trim();
      if (
        !/^[\p{L}\p{M} .+-]{1,18}$/u.test(name) ||
        cards().some((c) => c.name === name) ||
        $("#detail input:invalid")
      )
        return ($("#err").textContent =
          "Use a unique nickname with letters and valid amounts.");
      let id = get(4) ? 5 : 4;
      state.custom.push({
        id,
        name,
        type: $("#type").selectedOptions[0].text,
        fee: val("fee"),
        a: "#184136",
        b: "#559c76",
        status: "Custom",
        overrides: categories
          .slice(0, 5)
          .map((n, i) =>
            $("#override" + i).value === "" ? null : val("override" + i),
          ),
        rates: [val("on"), val("off")],
        caps: [val("cap")],
        minimum: 1,
        links: [],
      });
      attach(id);
    };
  }
  function edit(id) {
    let c = get(id);
    modal(
      c.name,
      "<p>" +
        summary(c) +
        "</p>" +
        links(c) +
        (state.dinersNotice && c.key === "hdfc-diners-black"
          ? "<p>Previously combined caps are now separate. Check grocery, utility and SmartBuy balances before saving.</p>"
          : "") +
        progressFields(c) +
        ((rules[c.key] || unit(c.row)) && !c.step
          ? field("Your value per point (₹)", "point", point(c), 100)
          : "") +
        (c.step
          ? field("Your value per point (₹)", "point", point(c), 100) +
            (id === 0 || c.key === "hdfc-diners-black"
              ? c.caps
                  .map((cap, i) =>
                    field(
                      [
                        "SmartBuy bonus",
                        "Grocery",
                        "Utility",
                        "Standard purchase",
                      ][i] +
                        " points already earned / " +
                        cap,
                      "used" + i,
                      state.usage[id]?.[i] || 0,
                      cap,
                    ),
                  )
                  .join("")
              : "")
          : c.caps
              .map((cap, i) =>
                cap && (!c.generic || c.caps.indexOf(cap) === i)
                  ? field(
                      "Rewards already earned (₹) · " +
                        (id === 3
                          ? (i ? "offline" : "online") + " this statement"
                          : c.generic
                            ? escapeText(
                                c.buckets
                                  .filter((b, j) => c.caps[j] === cap)
                                  .join(" / "),
                              )
                            : "this month") +
                        " / " +
                        money(cap),
                      "used" + i,
                      state.usage[id]?.[i] || 0,
                      cap,
                    )
                  : "",
              )
              .join("")) +
        check("waived", "My annual fee is waived", state.fees[id]) +
        field(
          "Annual perks you actually use (₹)",
          "perk",
          state.perks[id] || 0,
        ) +
        '<button class="primary" id="save">Save changes</button><button class="link" id="remove">Remove from wallet</button>',
    );
    bindGoals(c);
    $("#save").onclick = () => {
      if ($("#detail input:invalid")?.closest("details"))
        $("#detail input:invalid").closest("details").open = true;
      if ($("#detail input:invalid"))
        return $("#detail input:invalid").reportValidity();
      const progress = readProgress(c);
      if (!progress) return;
      state.progress[id] = progress;
      if (c.key === "hdfc-diners-black") state.dinersNotice = false;
      if ($("#point")) {
        if (!c.step && !rules[c.key] && val("point") === unit(c.row))
          delete state.values[id];
        else state.values[id] = val("point");
      }
      if (c.caps)
        state.usage[id] = c.caps.map((v, i) =>
          v && $("#used" + i) ? val("used" + i) : 0,
        );
      state.fees[id] = $("#waived").checked;
      state.perks[id] = val("perk");
      dlg.close();
      save();
      go(tab);
    };
    $("#remove").onclick = () => {
      if (rules[c.key] || unit(c.row)) delete state.values[id];
      state.recent = state.recent?.filter((r) => r.id !== id);
      state.ids = state.ids.filter((x) => x !== id);
      state.custom = state.custom.filter((x) => x.id !== id);
      for (let k of ["usage", "perks", "fees", "progress"]) delete state[k][id];
      exclude = exclude.filter((x) => x !== id);
      dlg.close();
      save();
      go(tab);
    };
  }
  function recent() {
    return state.recent?.length
      ? '<details style="grid-column:1/-1"><summary>Recent purchases · last ' +
          state.recent.length +
          "</summary>" +
          state.recent
            .map(
              (r) =>
                '<div class="list">' +
                r.date +
                " · " +
                get(r.id)?.name +
                " · " +
                categories[r.category] +
                " · " +
                money(r.amount) +
                "<br>Estimated direct rewards " +
                money(r.reward) +
                "</div>",
            )
            .join("") +
          "</details>"
      : "";
  }
  function wallet() {
    $("#view").innerHTML =
      '<div id="wallet"><section><div class="row"><h2>My cards (' +
      held().length +
      ')</h2><button class="primary" onclick="add()">＋ Add card</button></div>' +
      held()
        .map((c) =>
          tile(c, {
            why: summary(c) + progressLine(c),
            value:
              c.fee == null ? "Unknown" : money(state.fees[c.id] ? 0 : c.fee),
            label: "annual fee + tax",
          }),
        )
        .join("") +
      recent() +
      '<p class="note">Saved in this browser only. Edit a card to adjust point values, annual perks, fee waivers or cap usage. Eligibility answers last only until reload.</p><button class="link" onclick="clearAll()">Clear local data</button></section></div>';
  }
  function clearAll() {
    modal(
      "Clear local data?",
      '<p>This removes your cards, budget and preferences.</p><button class="primary" id="clear">Clear everything</button>',
    );
    $("#clear").onclick = () => {
      state = initial();
      profile = {};
      exclude = [];
      amount = 2500;
      category = channel = 0;
      save();
      dlg.close();
      go(0);
    };
  }

  function eligible(id) {
    if (stale(get(id))) return "Needs review";
    if (id === 0) return "Invite only";
    if (!profile.age) return "Check profile";
    if (get(id).generic) {
      const r = get(id).row;
      if (
        (r.minAgeYears && profile.age < r.minAgeYears) ||
        (r.maxAgeYears && profile.age > r.maxAgeYears) ||
        (r.minSalaryRs &&
          profile.job === 0 &&
          profile.income / 12 < r.minSalaryRs)
      )
        return "Outside screen";
      return "Partial screen";
    }
    const {
      age,
      job,
      income,
      good,
      stable,
      account,
      india,
      bank,
      city,
      months,
    } = profile;
    if (id === 1) return account ? "Account matches" : "Account needed";
    if (id === 3)
      return age >= 21 && age <= 70 && job < 2 && stable && good
        ? "Basic match"
        : "Outside screen";
    return age >= 19 &&
      job < 2 &&
      income >= (job ? 1500000 : 2500000) &&
      good &&
      india &&
      bank &&
      city &&
      (job === 0 || months)
      ? "Basic match"
      : "Outside screen";
  }
  function screen() {
    const p = profile;
    modal(
      "Eligibility check",
      "<p>Most cards only disclose some age and salary limits. Missing criteria remain unknown. Self-reported only. Banks decide approval. Answers stay in memory until reload.</p>" +
        field("Age in completed years", "age", p.age, 110) +
        select(
          "Occupation",
          "job",
          ["Salaried", "Self-employed", "Other"],
          p.job || 0,
        ) +
        field("Personal annual income (₹)", "income", p.income, 1e10) +
        check("stable", "Stable income", p.stable) +
        check("good", "Good credit history and no defaults", p.good) +
        check(
          "account",
          "Resident Indian with HDFC savings, current or salary account",
          p.account,
        ) +
        "<details><summary>Amex Platinum checks</summary>" +
        check("india", "Resident Indian with an Indian address", p.india) +
        check(
          "bank",
          "Indian or multinational bank savings or current account in India",
          p.bank,
        ) +
        check(
          "months",
          "If self-employed, trading for over 12 months",
          p.months,
        ) +
        check("city", "I live in a city served by Amex India", p.city) +
        '<p>Delhi NCR, Mumbai, Bengaluru, Chennai, Pune, Hyderabad, Jaipur, Kolkata, Indore, Coimbatore, Chandigarh Tricity, Ahmedabad, Surat, Vadodara, Bhopal, Bhubaneswar, Ernakulam, Vijayawada, Lucknow, Ludhiana, Nagpur, Nashik, Thiruvananthapuram, Mysuru, Cuttack or Visakhapatnam.</p></details><button class="primary" id="apply">Check my profile</button>',
    );
    $("#apply").onclick = () => {
      if (
        !val("age") ||
        $("#detail input:invalid") ||
        !Number.isInteger(val("age"))
      )
        return $("#age").focus();
      profile = {
        age: val("age"),
        job: +$("#job").value,
        income: val("income"),
      };
      for (const n of [
        "good",
        "stable",
        "india",
        "account",
        "bank",
        "months",
        "city",
      ])
        profile[n] = $("#" + n).checked;
      modal(
        "Your eligibility screen",
        catalog
          .slice(0, 4)
          .map(
            (c) =>
              '<div class="list"><b>' +
              c.name +
              " · " +
              eligible(c.id) +
              "</b><p>" +
              [
                "Invitation required.",
                "Resident Indian HDFC account route only. NRE customers should check with HDFC.",
                c.status +
                  ". Over 18, ₹25 lakh salaried or ₹15 lakh self-employed, plus address, bank, city, business and credit checks.",
                "General SBI screen only. Ages 21–70, salaried or self-employed, stable income and good credit. Product underwriting still applies.",
              ][c.id] +
              "</p>" +
              links(c) +
              "</div>",
          )
          .join("") +
          '<button class="primary" onclick="dlg.close()">Done</button>',
      );
      if (tab === 1) plan();
    };
  }
  let memo = new Map();
  function optimize(cs, newId = -1) {
    const empty = { net: 0, gross: 0, fees: 0, perks: 0, bonus: 0, route: [] };
    if (!cs.length) return empty;
    const mask = state.budget.reduce((m, x, i) => (x ? m | (1 << i) : m), 0);
    function solve(n, m) {
      if (!n) return m ? null : empty;
      const c = cs[n - 1],
        key =
          cs
            .slice(0, n)
            .map((x) => x.id)
            .join(",") +
          ":" +
          m +
          ":" +
          (c.id === newId);
      if (memo.has(key)) return memo.get(key);
      let best = null;
      for (let s = m; ; s = (s - 1) & m) {
        const prev = solve(n - 1, m ^ s);
        if (prev) {
          let transactions = 0,
            spend = 0,
            gross = 0,
            used = [],
            route = [],
            ok = true;
          for (let i = 0; i < 5; i++)
            if (s & (1 << i)) {
              const amount = state.budget[i],
                count = state.counts[i],
                r = reward(c, amount / count, i, [], state.channels[i], true);
              if (!r) {
                ok = false;
                break;
              }
              const before = used[r.slot] || 0,
                cap = c.caps?.[r.slot] || Infinity;
              const credited = Math.min(r.earned * count, cap - before);
              let value =
                c.step || r.slot < 0
                  ? r.n * count - (r.earned * count - credited) * point(c)
                  : credited * (r.scale ?? 1);
              if (c.key === "axis-magnus" && state.progress[c.id]?.limit) {
                // Estimate accelerated blocks using recurring monthly spend in category order.
                const limit = state.progress[c.id].limit;
                const eligible = Math.max(
                  0,
                  Math.min(spend + amount, 150000 + limit) -
                    Math.max(spend, 150000),
                );
                const blocks = Math.min(
                  Math.floor(eligible / 200),
                  Math.floor(amount / count / 200) * count,
                );
                value += blocks * 23 * point(c);
              }
              used[r.slot] = before + credited;
              gross += value * 12;
              spend += amount;
              if (amount / count >= programs[c.key]?.count?.minimum)
                transactions += count;
              route.push([i, c.name, value]);
            }
          if (ok) {
            const fee =
              state.fees[c.id] ||
              (c.id !== newId && c.waiver && spend * 12 >= c.waiver)
                ? 0
                : (c.id === newId ? (c.joining ?? c.fee) : c.fee) * 1.18;
            const perk = state.perks[c.id] || 0,
              bonus =
                annualBonus(targets(c), spend) +
                (transactions >= programs[c.key]?.count?.target
                  ? 12000 * point(c)
                  : 0),
              net = prev.net + gross + perk + bonus - fee;
            if (!best || net > best.net)
              best = {
                net,
                gross: prev.gross + gross,
                bonus: prev.bonus + bonus,
                fees: prev.fees + fee,
                perks: prev.perks + perk,
                route: prev.route.concat(route),
              };
          }
        }
        if (!s) break;
      }
      memo.set(key, best);
      return best;
    }
    return (
      solve(cs.length, mask) || { ...empty, invalid: true, net: -Infinity }
    );
  }
  function planner() {
    $("#view").innerHTML =
      '<div class="layout"><aside><div class="row"><h2>Monthly spending</h2><button id="reset">Clear</button></div>' +
      categories
        .slice(0, 5)
        .map(
          (n, i) =>
            '<div style="display:grid;grid-template-columns:1fr 80px;gap:9px"><div>' +
            field(n + " (₹)", "x" + i, state.budget[i] || "") +
            "</div><div>" +
            field("Purchases", "count" + i, state.counts[i], 10000) +
            "</div></div>" +
            channelField(i, state.channels[i], "channel" + i),
        )
        .join("") +
      '<div class="row total">Total <b id="sum"></b></div><button class="link" onclick="screen()">Check eligibility →</button></aside><section id="plans"></section></div>';
    $("#reset").onclick = () => {
      state.channels.fill(0);
      state.budget.fill(0);
      state.counts.fill(1);
      save();
      planner();
    };
    function refresh() {
      for (let i = 0; i < 5; i++) {
        if (
          !$("#x" + i).validity.valid ||
          !$("#count" + i).validity.valid ||
          !Number.isInteger(val("count" + i)) ||
          val("count" + i) < 1
        ) {
          $("#plans").textContent =
            "Use non-negative amounts and whole purchase counts from 1 to 10,000.";
          return;
        }
      }
      state.channels = state.channels.map(
        (_, i) => +($("#channel" + i)?.value || 0),
      );
      state.budget = state.budget.map((_, i) => val("x" + i));
      state.counts = state.counts.map((_, i) => val("count" + i));
      save();
      plan();
    }
    document
      .querySelectorAll("aside input,aside select")
      .forEach((e) => (e.oninput = refresh));
    plan();
  }
  function breakdown(p) {
    return (
      "<details><summary>See the spending split</summary>" +
      p.route
        .map(
          ([k, n, v]) =>
            '<div class="list">' +
            categories[k] +
            " · " +
            channels[k][state.channels[k]] +
            " · " +
            n +
            "<br>" +
            money(v) +
            " / month</div>",
        )
        .join("") +
      "<p>Annual rewards " +
      money(p.gross) +
      " + milestones " +
      money(p.bonus) +
      " + perks " +
      money(p.perks) +
      " − fees " +
      money(p.fees) +
      "</p></details>"
    );
  }
  function plan() {
    const keepSplit = $("#plans aside > details")?.open;
    memo.clear();
    const sum = state.budget.reduce((a, b) => a + b, 0),
      mine = held(),
      base = optimize(mine),
      blocked =
        base.invalid ||
        mine.length !== state.ids.length ||
        mine.some((c) => stale(c) || c.fee == null),
      options = [];
    $("#sum").textContent = money(sum);
    if (!blocked && sum)
      for (let c of catalog) {
        if (
          c.fee == null ||
          c.joining === null ||
          state.ids.includes(c.id) ||
          stale(c) ||
          !["Open", "Account required"].includes(c.status)
        )
          continue;
        let status = eligible(c.id);
        if (
          ![
            "Basic match",
            "Account matches",
            "Check profile",
            "Partial screen",
          ].includes(status)
        )
          continue;
        for (let old of [null, ...mine]) {
          let p = optimize([...mine.filter((a) => a !== old), c], c.id);
          if (!p.invalid)
            options.push({
              p,
              title: (old ? "Replace " + old.name + " with " : "Add ") + c.name,
              status,
              c,
            });
        }
      }
    options.sort((a, b) => b.p.net - a.p.net);
    memo.clear();
    const top = options[0],
      better = top && top.p.net > base.net + 0.01;
    $("#plans").innerHTML =
      '<div class="row"><h2>Annual outlook</h2><button class="link" onclick="screen()">' +
      (profile.age ? "Edit profile" : "Check eligibility") +
      " →</button></div>" +
      (blocked
        ? '<div class="box">Missing terms or unsupported spending. Check your wallet and data status.</div>'
        : !sum
          ? '<div class="box">Enter monthly spending to compare your wallet with alternatives.</div>'
          : '<div class="box outlook">' +
            (better ? plastic(top.c) : "") +
            "<strong>" +
            (better
              ? profile.age
                ? top.title
                : "Potential fit · " + top.title
              : mine.length
                ? "Keep your current wallet"
                : "No positive match") +
            "</strong><p>" +
            (better
              ? money(top.p.net - base.net) +
                " estimated annual improvement · " +
                top.status
              : "No available comparison beats this estimate.") +
            "</p>" +
            (better ? breakdown(top.p) : "") +
            '</div><aside><div class="row"><b>Current wallet</b><b>' +
            money(base.net) +
            " / year</b></div>" +
            (mine.length
              ? breakdown(base)
              : '<button class="link" onclick="add()">Add existing cards</button>') +
            options
              .slice(better ? 1 : 0, 3)
              .map(
                (o) =>
                  '<div class="list choice">' +
                  plastic(o.c) +
                  "<b>" +
                  o.title +
                  "</b><p>" +
                  money(o.p.net) +
                  " / year · " +
                  o.status +
                  " · " +
                  links(o.c) +
                  "</p>" +
                  breakdown(o.p) +
                  "</div>",
              )
              .join("") +
            "</aside>") +
      "<details><summary>Featured card availability</summary>" +
      catalog
        .slice(0, 4)
        .map(
          (c) =>
            '<div class="list">' +
            c.name +
            " · " +
            (state.ids.includes(c.id)
              ? "In wallet"
              : c.status + " · " + eligible(c.id)) +
            "<br>" +
            links(c) +
            "</div>",
        )
        .join("") +
      '</details><p class="note">Steady-year estimate from fresh periods. Includes modeled and user-entered milestones, estimates the Magnus tier in category order if a limit is set, and excludes current progress. Avoid counting milestones again in annual perks. Monthly category totals divided into equal purchases, repeated 12 times. Each category goes to one card. Compares adding or replacing one card at renewal. Existing cards use projected waiver thresholds. New cards pay the first-year fee. Assumes 18% fee tax, fresh caps, no welcome bonuses and full repayment. Edit point values and used perks in My wallet. Verify benefits and eligibility before switching.</p>';
    if (keepSplit && $("#plans aside > details"))
      $("#plans aside > details").open = true;
  }
  function personal() {
    modal(
      "Start your wallet",
      '<p>Replace the sample cards and spending with an empty wallet. Add your cards by name and keep your information in this browser.</p><button class="primary" id="begin">Start with my cards</button>',
    );
    $("#begin").onclick = () => {
      state = initial();
      profile = {};
      category = channel = 0;
      exclude = [];
      amount = 2500;
      save();
      go(0);
      add();
    };
  }
  function go(t) {
    tab = t;
    document.querySelectorAll("nav button").forEach((b, i) => {
      b.className = i === t ? "active" : "";
      b.setAttribute("aria-pressed", i === t);
      b.onclick = () => go(i);
    });
    $("h1").textContent = [
      "Which card should I use?",
      "Plan your month",
      "Your wallet",
    ][t];
    $("#intro").textContent = [
      "Compare rewards before you pay.",
      "See how your spending changes the value of each card.",
      "Set your point values, annual fees and remaining reward limits.",
    ][t];
    $("#toast").innerHTML = state.sample
      ? '<span>Sample wallet</span><button onclick="personal()">Use my cards →</button>'
      : '<button class="primary" onclick="add()">＋ Add card</button>';
    badge();
    [picker, planner, wallet][t]();
  }
  Object.assign(window, {
    sync,
    go,
    personal,
    add,
    attach,
    edit,
    record,
    sample,
    sources,
    custom,
    clearAll,
    screen,
    example,
    dlg,
  });
  let first = false;
  try {
    first = !localStorage.getItem(key);
  } catch {}
  if (first) sample();
  else go(0);
  sync();
  setInterval(sync, 6 * 3600000);
}
start().catch((err) => {
  console.error(err);
  document.querySelector("#intro").textContent =
    "Could not load the card catalog. Please refresh.";
});
