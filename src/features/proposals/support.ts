import type { ProposalRead } from "./proposalsApi";

export const askOptions = [
  { id: "cash", label: "Cash sponsorship" },
  { id: "in_kind", label: "In-kind support" },
  { id: "prizes", label: "Promo codes for guests" },
  { id: "pickup", label: "Pickup & drop-off point" },
];

/** Older API deployments return only free text and the two quantities. */
export function askIdsFor(
  read: Pick<ProposalRead, "keyAsk" | "supportTypes" | "codesNeeded" | "cashNeeded">,
) {
  const text = read.keyAsk ?? "";
  const types = read.supportTypes;
  const ids: string[] = [];
  if (
    types?.includes("cash") ||
    (read.cashNeeded ?? 0) > 0 ||
    (!types &&
      /\b(cash|funding|financial support|financial sponsorship|money|sponsorship fee)\b/i.test(text))
  )
    ids.push("cash");
  if (types?.includes("in_kind") || (!types && /\bin[\s-]?kind\b/i.test(text))) ids.push("in_kind");
  if (
    types?.includes("promo_codes") ||
    (read.codesNeeded ?? 0) > 0 ||
    (!types && /\b(promo(?:tional)? codes?|ride codes?|vouchers?|discount codes?)\b/i.test(text))
  )
    ids.push("prizes");
  if (types?.includes("pickup") || (!types && /pick[\s-]?up|drop[\s-]?off|shuttle/i.test(text)))
    ids.push("pickup");
  return ids;
}

export function supportRequest(ids: string[], cash: string, codes: string, note: string) {
  const asks = askOptions
    .filter((o) => ids.includes(o.id))
    .map((o) => {
      if (o.id === "cash" && Number(cash) > 0) return o.label + ": $" + Number(cash);
      if (o.id === "prizes" && Number(codes) > 0) return o.label + ": " + Number(codes);
      return o.label;
    });
  return {
    asks,
    keyAsk: [asks.join(", "), note.trim()].filter(Boolean).join(" — "),
    codesNeeded: ids.includes("prizes") ? Number(codes) : 0,
  };
}
