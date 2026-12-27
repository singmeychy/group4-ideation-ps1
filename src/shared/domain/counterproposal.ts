import type { OfferTerms, Proposal } from "@/types/proposal";
import { askById, organizerDisplay } from "@/shared/domain/partner";
import { discountById } from "@/shared/domain/promo";
import { formatDates } from "@/shared/format/dates";
import { offeredItems } from "@/features/scoring/review";

/**
 * The counterproposal message — a baseline the reviewer edits, built from
 * the recommended offer. It never states the internal value or cost: the
 * organizer sees what Grab provides and what Grab asks for, nothing else.
 *
 * Regenerate cycles the wording, standing in for a model call.
 */

const OPENERS = [
  (name: string) => `Thanks for sending us ${name}. We'd like to support it — here is our offer.`,
  (name: string) =>
    `Thank you for thinking of Grab for ${name}. We've reviewed your proposal and would like to offer the following.`,
  (name: string) => `Thanks for sending ${name}. Here's what Grab can put in, and what we'd ask in return.`,
];

const CLOSERS = [
  "If this works for you, accept the offer in the portal and we'll prepare the agreement. Happy to talk through any changes.",
  "You can accept this in the portal, or propose changes if something doesn't fit.",
  "Let us know what you think — accept in the portal, or send us your changes.",
];

export const DRAFT_VARIANTS = OPENERS.length;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** What Grab provides, one line each — shared with the organizer's offer view. */
export function grabProvides(terms: OfferTerms): string[] {
  const s = terms.scheme;
  const d = discountById(s.discountId);
  return [
    ...(s.cash ? ["$"+s.cash.toLocaleString("en-US")+" cash sponsorship"] : []),
    ...(s.codes ? [
    `${s.codes.toLocaleString()} ride codes — ${d.label}, ${
      s.perUser === 1 ? "one per guest" : `up to ${s.perUser} per guest`
    }`,
    `Valid ${formatDates(s.validFrom, s.validTo)}, ${lowerFirst(s.rideArea)}`,
    ] : []),
    ...terms.inKind.filter(Boolean),
  ];
}

/** What the organizer provides: what they offered, plus what Grab asks. */
export function partnerProvides(p: Proposal, terms: OfferTerms): string[] {
  const offered = offeredItems(p);
  const asks = terms.asks
    .map((id) => askById(id))
    .filter((a) => a !== undefined)
    .map((a) => a.deliverable);
  // "Booth at the entrance" replaces the plain booth they already offered.
  const movesBooth = terms.asks.includes("booth-entrance");
  return [
    ...offered.filter((o) => !(movesBooth && o.startsWith("Grab booth"))),
    ...asks,
  ];
}

export function draftCounterproposal(
  p: Proposal,
  terms: OfferTerms,
  variant = 0
): string {
  const v = ((variant % DRAFT_VARIANTS) + DRAFT_VARIANTS) % DRAFT_VARIANTS;
  const opener = p.counter
    ? `Thanks for your suggested changes${
        p.counter.changes.length ? ` (${p.counter.changes.join(", ").toLowerCase()})` : ""
      }. We've looked at them — here is our revised offer.`
    : OPENERS[v]!(p.eventName);

  const bullets = (lines: string[]) => lines.map((l) => `• ${l}`).join("\n");

  return [
    `Hi ${organizerDisplay(p.contactEmail)} team,`,
    opener,
    `What Grab provides\n${bullets(grabProvides(terms))}`,
    `What we ask in return\n${bullets(partnerProvides(p, terms))}`,
    CLOSERS[v]!,
    "Grab Partnership Team",
  ].join("\n\n");
}
