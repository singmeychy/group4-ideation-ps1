import { test } from "node:test";
import assert from "node:assert/strict";
import { askIdsFor, supportRequest } from "../src/features/proposals/support.ts";

test("cash plus in-kind does not invent codes", () => {
  const ids = askIdsFor({
    supportTypes: ["cash", "in_kind"],
    keyAsk: "Sponsorship",
    cashNeeded: 3000,
    codesNeeded: null,
  });
  assert.deepEqual(ids, ["cash", "other"]);
  const r = supportRequest(ids, "3000", "200", "");
  assert.equal(r.codesNeeded, 0);
  assert.equal(r.keyAsk, "Cash sponsorship: $3,000, Something else");
});
test("mixed request preserves exact extracted amounts until unticked", () => {
  const ids = askIdsFor({
    supportTypes: ["cash", "in_kind", "promo_codes"],
    keyAsk: null,
    cashNeeded: 500,
    codesNeeded: 200,
  });
  const r = supportRequest(ids, "500", "200", "Vouchers");
  assert.equal(r.codesNeeded, 200);
  assert.match(r.keyAsk, /Cash sponsorship: \$500, Promo codes for guests: 200/);
  assert.equal(supportRequest(["prizes"], "500", "200", "").keyAsk, "Promo codes for guests: 200");
});
test("older API fallback and explicit empty answers", () => {
  const fields = { keyAsk: "financial support and in-kind donations", cashNeeded: null, codesNeeded: null };
  assert.deepEqual(askIdsFor(fields), ["cash", "other"]);
  assert.deepEqual(askIdsFor({ ...fields, supportTypes: [] }), []);
  assert.deepEqual(askIdsFor({ ...fields, keyAsk: "200 ride promo codes", codesNeeded: 200 }), ["prizes"]);
});

test("pickup uses Details and promo needs no extra checkbox", () => {
  const base = {keyAsk: null, cashNeeded: null, codesNeeded: null};
  assert.deepEqual(askIdsFor({...base, supportTypes: ["pickup"]}), ["other"]);
  assert.deepEqual(askIdsFor({...base, supportTypes: ["in_kind", "promo_codes"]}), ["prizes"]);
  assert.equal(supportRequest(["cash"], "3000", "200", "").keyAsk, "Cash sponsorship: $3,000");
});
