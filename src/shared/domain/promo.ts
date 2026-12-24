/**
 * The discounts Grab offers event partners. The portal only recommends one
 * and writes it into the agreement — it never creates codes. Grab sets those
 * up in its own systems once the agreement is signed.
 *
 * A fixed list beats free text nobody can report on.
 */

export interface Discount {
  id: string;
  label: string;
  kind: "Percent off" | "Fixed amount" | "Free ride";
  /** Most Grab pays on a single ride. */
  cap: number;
  /** What Grab pays on an average used code, from past campaigns. */
  avgValue: number;
}

export const DISCOUNTS: Discount[] = [
  { id: "pct30", label: "30% off, up to $2", kind: "Percent off", cap: 2, avgValue: 0.9 },
  { id: "pct50", label: "50% off, up to $3", kind: "Percent off", cap: 3, avgValue: 1.6 },
  { id: "flat1", label: "$1 off any ride", kind: "Fixed amount", cap: 1, avgValue: 1 },
  { id: "free5", label: "Free ride, up to $5", kind: "Free ride", cap: 5, avgValue: 3.5 },
];

export const discountById = (id: string): Discount =>
  DISCOUNTS.find((d) => d.id === id) ?? DISCOUNTS[0]!;

/** "$1,240" — every dollar figure in the portal reads the same way. */
export const usd = (n: number) => `$${Math.round(n).toLocaleString()}`;
