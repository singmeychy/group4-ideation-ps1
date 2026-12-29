import type { ProposalRead } from "./proposalsApi";

export const askOptions = [
  { id: "cash", label: "Cash sponsorship" },
  { id: "prizes", label: "Promo codes for guests" },
  { id: "other", label: "Something else" },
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
  const inKind = types?.includes("in_kind") ?? /\bin[\s-]?kind\b/i.test(text);
  if (
    types?.includes("promo_codes") ||
    (read.codesNeeded ?? 0) > 0 ||
    (!types && /\b(promo(?:tional)? codes?|ride codes?|vouchers?|discount codes?)\b/i.test(text))
  )
    ids.push("prizes");
  if (types?.includes("pickup") || (!types && /pick[\s-]?up|drop[\s-]?off|shuttle/i.test(text)))
    ids.push("other");
  else if ((inKind && !ids.includes("prizes")) || (!types && !ids.length && text.trim()))
    ids.push("other");
  return ids;
}

export function supportRequest(ids: string[], cash: string, codes: string, note: string) {
  const asks = askOptions
    .filter((o) => ids.includes(o.id))
    .map((o) => {
      if (o.id === "cash" && Number(cash) > 0) return o.label + ": $" + Number(cash).toLocaleString("en-US");
      if (o.id === "prizes" && Number(codes) > 0) return o.label + ": " + Number(codes).toLocaleString("en-US");
      return o.label;
    });
  return {
    asks,
    keyAsk: [asks.join(", "), note.trim()].filter(Boolean).join(" — "),
    codesNeeded: ids.includes("prizes") ? Number(codes) : 0,
  };
}
