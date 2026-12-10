import type { Promo, Proposal } from "../types/proposal";

/**
 * Promo codes are Grab's side of the bargain, so the partnership team issues
 * them — an organizer cannot mint their own. Everything here is a starting
 * point the admin can overwrite before the campaign goes live.
 */

/** What the team offers. A fixed list beats free text nobody can report on. */
export const DISCOUNTS = [
  "30% off, up to $2",
  "50% off, up to $3",
  "$1 off any ride",
  "Free ride, up to $5",
];

/** A readable default built from the event name. */
export function suggestedCode(eventName: string): string {
  const slug = eventName.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase();
  return `GRAB${slug || "EVENT"}`;
}

/**
 * The volume agreed during review — not the whole crowd. Issuing one code
 * per guest would hand out far more ride value than was ever negotiated.
 */
export const suggestedQuantity = (p: Proposal) => p.codesNeeded;

export function draftPromo(p: Proposal): Omit<Promo, "redeemed"> {
  return {
    code: suggestedCode(p.eventName),
    discount: DISCOUNTS[0],
    quantity: suggestedQuantity(p),
  };
}

/** Two live campaigns sharing a code could not be told apart in reporting. */
export function codeError(code: string, taken: string[]): string | null {
  const value = code.trim().toUpperCase();
  if (value.length < 4) return "Use at least 4 characters";
  if (!/^[A-Z0-9]+$/.test(value)) return "Letters and numbers only";
  if (taken.includes(value)) return "Another campaign already uses this code";
  return null;
}

/** Quantity cannot drop below what guests have already redeemed. */
export function quantityError(quantity: number, redeemed: number): string | null {
  if (!Number.isFinite(quantity) || quantity < 1) return "Issue at least 1 code";
  if (quantity < redeemed) return `${redeemed} already redeemed — cannot go lower`;
  return null;
}
