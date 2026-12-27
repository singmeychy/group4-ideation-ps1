import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";
import { supportRequest } from "../src/features/proposals/support.ts";

test("requests survive the handoff to the staff offer and organizer summary", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
  try {
    const { recommendScheme, schemeCost } = await server.ssrLoadModule("/src/shared/domain/scheme.ts");
    const { grabProvides } = await server.ssrLoadModule("/src/shared/domain/counterproposal.ts");
    const event = {
      date: "2027-01-03",
      location: "Phnom Penh",
      partnerKind: "school",
      audienceSize: 241,
      audienceType: "Students",
      visibility: [],
    };
    const termsFor = (ids) =>
      recommendScheme({ ...event, ...supportRequest(ids, "3000", "200", "") }).terms;
    const cash = termsFor(["cash", "in_kind"]);
    assert.equal(cash.scheme.cash, 3000);
    assert.equal(cash.scheme.codes, 0);
    assert.equal(schemeCost(cash.scheme), 3000);
    assert.doesNotMatch(grabProvides(cash).join(" "), /codes|valid/i);
    const mixed = termsFor(["cash", "prizes"]);
    assert.equal(mixed.scheme.codes, 200);
    assert.equal(schemeCost({ ...mixed.scheme, useRate: 0.5, avgDiscount: 1.25 }), 3125);
    assert.equal(termsFor(["prizes"]).scheme.cash, 0);
    assert.equal(termsFor(["in_kind"]).scheme.codes, 0);
  } finally {
    await server.close();
  }
});
