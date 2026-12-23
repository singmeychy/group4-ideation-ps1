/**
 * Mobile numbers, the way the portal reads and checks them.
 *
 * The organizer portal signs in by number rather than by address: everyone
 * who proposes an event already reaches Grab on a phone, and a number is the
 * one detail they can be relied on to type correctly. Numbers arrive spaced,
 * dashed or with the country code left off, so everything here compares the
 * digits and leaves the display alone.
 */

/** Cambodia, because that is where the demo's organizers are. */
export const DIAL_CODE = "+855";

/** Just the digits, with a leading + kept so a country code is not lost. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return value.trim().startsWith("+") ? `+${digits}` : digits;
}

/**
 * The comparable form: a local number is read as a Cambodian one, so
 * `012 345 678`, `+855 12 345 678` and `85512345678` are the same person.
 */
export function phoneKey(value: string): string {
  const digits = normalizePhone(value).replace(/^\+/, "");
  const local = digits.replace(/^855/, "").replace(/^0/, "");
  return `855${local}`;
}

/** Loose on purpose: long enough to be a real mobile, short enough to be one. */
export const isPhone = (value: string): boolean => {
  const digits = phoneKey(value).slice(3);
  return digits.length >= 8 && digits.length <= 11;
};

/** `+855 12 345 678` — grouped so a long string of digits stays readable. */
export function formatPhone(value: string): string {
  const digits = phoneKey(value);
  const local = digits.slice(3);
  const groups = local.length > 8 ? [2, 3, 4] : [2, 3, 3];
  const parts: string[] = [];
  let at = 0;
  for (const size of groups) {
    if (at >= local.length) break;
    parts.push(local.slice(at, at + size));
    at += size;
  }
  if (at < local.length) parts.push(local.slice(at));
  return `${DIAL_CODE} ${parts.join(" ")}`.trim();
}
