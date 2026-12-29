import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

const event = {
  id: "p1",
  date: "2027-01-03",
  location: "Phnom Penh",
  partnerKind: "school",
  audienceSize: 300,
  audienceType: "Students",
  visibility: [],
  keyAsk: "Promo codes for guests, Cash sponsorship: $1,000 — x",
};

const promo = (over = {}) => ({
  status: "ok",
  budget: 150,
  suggested_codes: 240,
  codes: 240,
  expected_cost: 150,
  expected_cost_low: 100,
  expected_cost_high: 200,
  use_rate: 0.5,
  avg_discount: 1.25,
  closest_events: [{ match_count: 4 }],
  ...over,
});
const none = { status: "not_enough_data", events_available: 1, needed: 3 };
const ready = (pct50, amount) => ({
  status: "ready",
  by: { pct50, pct30: none, flat1: none, free5: none },
  cash: amount === undefined ? none : { status: "ok", amount, closest_events: [] },
});
const offer = (over = {}) => ({
  value: 650,
  scheme: { discountId: "pct50", codes: 240, cash: 500, useRate: 0.5, avgDiscount: 1.25, perUser: 1, ...over },
  asks: ["booth"],
  inKind: [],
});

async function load(work) {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
  try {
    await work({
      ...(await server.ssrLoadModule("/src/features/scoring/forecast.ts")),
      ...(await server.ssrLoadModule("/src/features/scoring/offerBasis.ts")),
    });
  } finally {
    await server.close();
  }
}

test("taking a new forecast moves what was suggested and keeps what staff typed", () =>
  load(({ carryOver }) => {
    const from = { guests: 300, state: ready(promo(), 500) };
    const to = {
      guests: 300,
      state: ready(promo({ budget: 280, suggested_codes: 200, use_rate: 0.7, avg_discount: 2 }), 600),
    };

    const untouched = carryOver(event, offer(), from, to);
    assert.deepEqual([untouched.value, untouched.scheme.codes, untouched.scheme.cash], [880, 200, 600]);
    assert.deepEqual(untouched.asks, ["booth"]);

    const typed = carryOver(event, offer({ codes: 100, cash: 450 }), from, to);
    assert.deepEqual([typed.scheme.codes, typed.scheme.cash], [100, 450], "typed numbers stay");
    assert.equal(typed.value, 450 + 100 * 0.7 * 2, "at the new cost");

    const cash = carryOver(event, offer({ codes: 0 }), from, to);
    assert.deepEqual([cash.scheme.codes, cash.scheme.cash], [0, 600], "cash alone stays cash alone");

    const gone = carryOver(event, offer({ codes: 100, cash: 450 }), from, { guests: 300, state: ready(none, 600) });
    assert.deepEqual([gone.scheme.codes, gone.scheme.useRate], [100, 0.5], "no forecast: nothing moves");

    const resized = carryOver(event, offer({ codes: 100 }), from, { ...to, guests: 150 }, true);
    assert.equal(resized.scheme.codes, 150, "a new guest count sizes the codes again, one each at most");
  }));

test("the forecast kept with a sent offer is shown, for the codes asked", () =>
  load(({ savedForecast, forecastFor }) => {
    const sent = { ...offer(), forecast: { guests: 300, at: 1, promo: promo(), cash: none } };
    const kept = savedForecast(sent, 480);
    assert.equal(forecastFor(kept, "pct50").budget, 300, "twice the codes, twice the cost");
    assert.equal(forecastFor(kept, "flat1"), null);
    assert.equal(savedForecast(offer()), null, "older offers have none");
  }));

test("one request per proposal, asked again only when past events change", () =>
  load(async ({ loadForecast, noteForecastVersion, clearForecasts }) => {
    let version = "v1";
    const asked = [];
    const real = globalThis.fetch;
    globalThis.fetch = async (url) => {
      asked.push(String(url));
      const by = { pct50: promo(), pct30: none, flat1: none, free5: none };
      return new Response(JSON.stringify({ version, by, cash: none }), { status: 200 });
    };
    try {
      const first = await loadForecast("p1", 300);
      assert.equal(await loadForecast("p1", 300), first);
      noteForecastVersion("v1");
      await loadForecast("p1", 300);
      assert.equal(asked.length, 1, "four discounts and the cash come together");
      assert.match(asked[0], /\/proposals\/p1\/estimates\?guests=300$/);

      version = "v2";
      noteForecastVersion("v2");
      assert.notEqual(await loadForecast("p1", 300), first);
      await loadForecast("p1", 300);
      assert.equal(asked.length, 2);

      globalThis.fetch = async () => new Response("{}", { status: 503 });
      await assert.rejects(loadForecast("p2", 300));
      globalThis.fetch = async (url) => (asked.push(url), new Response(JSON.stringify({ version, by: {}, cash: none })));
      await loadForecast("p2", 300);
      assert.equal(asked.length, 3, "a failure is not kept");
      clearForecasts();
    } finally {
      globalThis.fetch = real;
    }
  }));
