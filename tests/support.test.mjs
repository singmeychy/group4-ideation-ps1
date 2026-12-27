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
  assert.deepEqual(ids, ["cash", "in_kind"]);
  const r = supportRequest(ids, "3000", "200", "");
  assert.equal(r.codesNeeded, 0);
  assert.equal(r.keyAsk, "Cash sponsorship: $3000, In-kind support");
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
  assert.match(r.keyAsk, /Cash sponsorship: \$500, In-kind support, Promo codes for guests: 200/);
  assert.equal(supportRequest(["prizes"], "500", "200", "").keyAsk, "Promo codes for guests: 200");
});
test("older API fallback and explicit empty answers", () => {
  const fields = { keyAsk: "financial support and in-kind donations", cashNeeded: null, codesNeeded: null };
  assert.deepEqual(askIdsFor(fields), ["cash", "in_kind"]);
  assert.deepEqual(askIdsFor({ ...fields, supportTypes: [] }), []);
  assert.deepEqual(askIdsFor({ ...fields, keyAsk: "200 ride promo codes", codesNeeded: 200 }), ["prizes"]);
});
