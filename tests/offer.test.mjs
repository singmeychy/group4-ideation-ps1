import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";
import { supportRequest } from "../src/features/proposals/support.ts";

const event = {
  date: "2027-01-03",
  location: "Phnom Penh",
  partnerKind: "school",
  audienceSize: 241,
  audienceType: "Students",
  visibility: [],
};

const promo = (over = {}) => ({
  status: "ok",
  budget: 300,
  suggested_codes: 240,
  use_rate: 0.5,
  avg_discount: 1.25,
  closest_events: [{ match_count: 4 }],
  ...over,
});
const none = { status: "not_enough_data", events_available: 1, needed: 3 };

async function load(work) {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
  try {
    await work({
      ...(await server.ssrLoadModule("/src/shared/domain/scheme.ts")),
      ...(await server.ssrLoadModule("/src/features/scoring/forecast.ts")),
      ...(await server.ssrLoadModule("/src/shared/domain/counterproposal.ts")),
    });
  } finally {
    await server.close();
  }
}

test("the first offer follows what was asked for and the forecast", () =>
  load(({ termsFromForecast, withCashAsk, suggestedCash, schemeCost, grabProvides }) => {
    const state = { status: "ready", by: { pct50: promo(), pct30: none, flat1: none, free5: none }, cash: none };
    const start = (ids, fair, cash = "3000", codes = "200") => {
      const p = { ...event, ...supportRequest(ids, cash, codes, "") };
      return withCashAsk(p, termsFromForecast(p, state), suggestedCash(p, fair));
    };

    const cash = start(["cash", "other"], 2100);
    assert.equal(cash.scheme.cash, 2100, "the share similar events got");
    assert.equal(cash.scheme.codes, 0);
    assert.equal(schemeCost(cash.scheme), 2100);
    assert.doesNotMatch(grabProvides(cash).join(" "), /codes|valid/i);
    assert.equal(start(["cash"], 9000).scheme.cash, 3000, "never above the ask");
    assert.equal(start(["cash"], null).scheme.cash, 3000, "no forecast: what they asked");

    const mixed = start(["cash", "prizes"], 2100);
    assert.equal(mixed.scheme.codes, 200);
    assert.equal(schemeCost(mixed.scheme), 2100 + 200 * 0.5 * 1.25);

    const codes = start(["prizes"], 2100);
    assert.equal(codes.scheme.cash, undefined);
    assert.equal(codes.scheme.codes, 200);
    assert.equal(start(["prizes"], null, "", "").scheme.codes, 240, "no number asked: the forecast's");
  }));

test("a new total or cash amount moves the codes, never past the limit", () =>
  load(({ setTotal, setCash }) => {
    const t = { value: 300, scheme: { discountId: "pct50", codes: 480, useRate: 0.5, avgDiscount: 1.25 }, asks: [], inKind: [] };
    assert.equal(setTotal(t, 150, 1000).scheme.codes, 240);
    const split = setCash(t, 200, 1000);
    assert.deepEqual([split.value, split.scheme.cash, split.scheme.codes], [300, 200, 160]);
    assert.equal(setTotal(t, 5000, 1000).scheme.codes, 1000);
  }));
