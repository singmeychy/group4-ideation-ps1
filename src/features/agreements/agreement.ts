import type { Agreement, AgreementSection, OfferTerms, Proposal } from "@/types/proposal";
import { VISIBILITY_LABELS, askById, organizerDisplay, proposalRef, type CounterAsk } from "@/shared/domain/partner";
import { discountById } from "@/shared/domain/promo";
import { addDays, formatDates } from "@/shared/format/dates";

/**
 * One standard template, filled from the approved terms. The AI fills the
 * blanks; a person reviews every word before it goes to the organizer.
 */

interface Deliverable {
  what: string;
  due: string;
}

/** When each thing the organizer offered is due, relative to the event. */
const OFFERED_DUE: Record<string, CounterAsk["due"]> = {
  booth: { from: "start", days: 0 },
  logo: { from: "start", days: -14 },
  banner: { from: "start", days: 0 },
  sticker: { from: "start", days: 0 },
  announcement: { from: "start", days: 0 },
  social: { from: "start", days: -7 },
};

function dueDate(p: Proposal, due: CounterAsk["due"]): string {
  if ("text" in due) return due.text;
  const anchor = due.from === "start" ? p.date : p.endDate || p.date;
  return formatDates(addDays(anchor, due.days));
}

/** Everything the partner owes, each with a date. */
export function deliverables(p: Proposal, terms: OfferTerms): Deliverable[] {
  const movesBooth = terms.asks.includes("booth-entrance");
  const offered = p.visibility
    .filter((v) => !(movesBooth && v === "booth"))
    .map((v) => ({
      what:
        v === "booth" && p.boothSpot && p.boothSpot !== "Not decided yet"
          ? `Grab booth in the ${p.boothSpot.toLowerCase()}`
          : VISIBILITY_LABELS[v] ?? v,
      due: dueDate(p, OFFERED_DUE[v] ?? { from: "start", days: 0 }),
    }));
  const asked = terms.asks
    .map((id) => askById(id))
    .filter((a) => a !== undefined)
    .map((a) => ({ what: a.deliverable, due: dueDate(p, a.due) }));
  return [...offered, ...asked];
}

const bullets = (lines: string[]) => lines.map((l) => `• ${l}`).join("\n");

export function draftAgreement(p: Proposal, terms: OfferTerms, now = Date.now()): Agreement {
  const s = terms.scheme;
  const d = discountById(s.discountId);
  const partner = organizerDisplay(p.contactEmail);
  const lastDay = p.endDate || p.date;

  const sections: AgreementSection[] = [
    {
      id: "parties",
      title: "1. Parties",
      body: [
        "This agreement is between:",
        bullets([
          'Grab ("Grab"), represented by the Grab Partnership Team; and',
          `${partner} ("the Partner"), contact ${p.contactEmail}.`,
        ]),
        "It is arranged through the Grab Event Partner Portal, operated by EventDesk.",
      ].join("\n"),
    },
    {
      id: "event",
      title: "2. The event",
      body: [
        `Event: ${p.eventName}`,
        `Dates: ${formatDates(p.date, p.endDate)}`,
        `Venue: ${p.location}`,
        `Expected guests: ${p.audienceSize.toLocaleString()}`,
        `Portal reference: ${proposalRef(p.id)}`,
      ].join("\n"),
    },
    {
      id: "grab",
      title: "3. What Grab provides",
      body: [
        "A ride promo scheme for the Partner's guests. Grab creates and sends the codes from its own systems.",
        bullets([
          `Discount: ${d.label} (${d.kind.toLowerCase()}, capped at $${d.cap} per ride)`,
          `Number of codes: ${s.codes.toLocaleString()}, ${s.perUser} per user`,
          `Valid: ${formatDates(s.validFrom, s.validTo)}`,
          `Ride area: ${s.rideArea}`,
          ...terms.inKind.filter(Boolean).map((i) => `In kind: ${i}`),
        ]),
      ].join("\n"),
    },
    {
      id: "partner",
      title: "4. What the Partner provides",
      body: bullets(deliverables(p, terms).map((x) => `${x.what} — due ${x.due}`)),
    },
    {
      id: "reporting",
      title: "5. Reporting after the event",
      body: [
        `By ${formatDates(addDays(lastDay, 14))}, the Partner sends Grab:`,
        bullets([
          "Final attendance numbers",
          "Photos of the Grab booth, logo and banners at the venue",
        ]),
        "Grab may share code usage figures with the Partner on request.",
      ].join("\n"),
    },
    {
      id: "term",
      title: "6. Term",
      body: `From signature until ${formatDates(addDays(lastDay, 30))}, 30 days after the event. Either party may end it early in writing if the event is cancelled or moved.`,
    },
    {
      id: "clauses",
      title: "7. Standard clauses",
      body: bullets([
        "Brand use: each party uses the other's name and logo only as agreed here. [Standard text]",
        "Confidentiality: terms of this agreement stay between the parties. [Standard text]",
        "Cancellation: if the event is cancelled, unused codes are withdrawn. [Standard text]",
        "Liability: neither party is liable for the other's guests or services. [Standard text]",
        "Governing law: [To be confirmed by Grab legal]",
      ]),
    },
  ];

  return { sections, generatedAt: now };
}
