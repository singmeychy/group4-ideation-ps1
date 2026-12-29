import type { Cadence, PartnerKind, Proposal } from "@/types/proposal";
import type { IconName } from "@/shared/ui/Icon";

/* ------------------------------------------------------------ Partner kind
 * Grab does not only sponsor event organisers. A KOL wedding or a shop
 * opening can still reach the right riders, so the form asks up front and
 * the value estimate treats each kind differently.
 */

export interface KindView {
  label: string;
  /** Tighter wording for chips and table cells. */
  short: string;
  icon: IconName;
  /** Baseline rider overlap, before the audience answers adjust it. */
  fit: number;
  /** How likely guests are to need a ride to and from it. */
  ride: number;
  /**
   * How often this kind of thing recurs. The form does not ask, so the
   * long-term criterion starts from the nature of the event and the reviewer
   * confirms it in the chat.
   */
  cadence: Cadence;
}

export const PARTNER_KINDS: Record<PartnerKind, KindView> = {
  "career-fair": { label: "Career or job fair", short: "Career fair", icon: "users", cadence: "yearly", fit: 90, ride: 85 },
  school: { label: "School or campus event", short: "School event", icon: "clipboard", cadence: "quarterly", fit: 88, ride: 78 },
  festival: { label: "Festival or concert", short: "Festival", icon: "megaphone", cadence: "yearly", fit: 72, ride: 85 },
  corporate: { label: "Business or corporate", short: "Business", icon: "store", cadence: "yearly", fit: 62, ride: 70 },
  kol: { label: "KOL or influencer event", short: "KOL event", icon: "sparkle", cadence: "quarterly", fit: 70, ride: 60 },
  wedding: { label: "Wedding or party", short: "Wedding", icon: "bowl", cadence: "first", fit: 45, ride: 65 },
  other: { label: "Other", short: "Other", icon: "grid", cadence: "first", fit: 55, ride: 60 },
};

export const CADENCES: Record<Cadence, { label: string; score: number }> = {
  first: { label: "First one", score: 40 },
  yearly: { label: "Once a year", score: 65 },
  quarterly: { label: "Every few months", score: 85 },
  monthly: { label: "Monthly or more", score: 95 },
};

/** Where a booth sits decides how many guests actually see it. */
export const BOOTH_SPOTS: Record<string, number> = {
  Entrance: 100,
  "Main hall": 85,
  "Stage area": 80,
  "Food area": 70,
  "Not decided yet": 55,
};

/** What an organizer can offer Grab, in the words the portal uses. */
export const VISIBILITY_LABELS: Record<string, string> = {
  booth: "Grab booth",
  logo: "Logo on materials",
  banner: "Banner at venue",
  sticker: "Stickers / flyers",
  announcement: "Stage mention",
  social: "Social media post",
};

/* -------------------------------------------------------------- Audience
 * Free text from the deck ("University students, Young professionals") is
 * read into one of five segments, so proposals and past deals can be
 * compared like for like.
 */

export type AudienceSegment = "students" | "young-pro" | "business" | "families" | "mixed";

export const SEGMENT_LABELS: Record<AudienceSegment, string> = {
  students: "Students",
  "young-pro": "Young professionals",
  business: "Business guests",
  families: "Families",
  mixed: "Mixed crowd",
};

/** When the organizer did not describe the crowd, the event kind implies one. */
const KIND_SEGMENT: Record<PartnerKind, AudienceSegment> = {
  "career-fair": "students",
  school: "students",
  festival: "young-pro",
  corporate: "business",
  kol: "young-pro",
  wedding: "families",
  other: "mixed",
};

export function audienceSegment(p: Pick<Proposal, "audienceType" | "partnerKind">): AudienceSegment {
  const text = p.audienceType.toLowerCase();
  if (/student|university|campus|school|gen z/.test(text)) return "students";
  if (/young professional|graduate/.test(text)) return "young-pro";
  if (/business|corporate|executive/.test(text)) return "business";
  if (/family|families|parent|friends|neighbour|tourist/.test(text)) return "families";
  if (text.trim() === "") return KIND_SEGMENT[p.partnerKind];
  return "mixed";
}

/* -------------------------------------------------------------- Guests */

/**
 * Guest count as a band — nobody knows their exact headcount up front. The
 * value is what the maths uses for the band; it is never shown as a count.
 */
export const GUEST_SIZES: { id: string; label: string; value: number }[] = [
  { id: "s", label: "Under 100", value: 80 },
  { id: "m", label: "100 – 300", value: 200 },
  { id: "l", label: "300 – 1,000", value: 600 },
  { id: "xl", label: "1,000+", value: 1500 },
];

/** The band that was picked, or the count when the PDF gave a real one. */
export const guestLabel = (guests: number) =>
  GUEST_SIZES.find((s) => s.value === guests)?.label ?? guests.toLocaleString();

/* ------------------------------------------------------------- Helpers */

/**
 * A short, stable code for one proposal. Three "School Open Day" entries
 * from three schools look alike in a list; this is what the team can say
 * out loud and search for.
 */
export function proposalRef(id: string): string {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return `GP-${hash.toString(36).toUpperCase().slice(-4).padStart(4, "0")}`;
}

/** The organizer's domain — the quickest read on who actually sent it. */
export const organizerName = (email: string) =>
  email.split("@")[1]?.split(".")[0] ?? email;

/** "northbridge" → "Northbridge", for sentences and agreements. */
export const organizerDisplay = (email: string) => {
  const name = organizerName(email);
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/** Roughly what the organizer's ask would cost Grab, before any offer. */
export const codeValue = (codes: number) => codes * 2;

export const daysWaiting = (p: Proposal) =>
  Math.max(0, Math.floor((Date.now() - p.submittedAt) / 86_400_000));

/* ------------------------------------------------------------ Counter-asks
 * "What can Grab ask from them back?" — the gaps a reviewer would otherwise
 * spot by hand. Each one is a line for the counterproposal and, once agreed,
 * a deliverable with a due date in the agreement.
 */

export interface CounterAsk {
  id: string;
  label: string;
  /** The sentence for a chat message. */
  message: string;
  /** How it reads as an agreement deliverable. */
  deliverable: string;
  /** Days from the event's first day (negative = before) or last day. */
  due: { from: "start" | "end"; days: number } | { text: string };
}

const ASKS: Record<string, CounterAsk> = {
  "add-booth": {
    id: "add-booth",
    label: "Grab booth at the entrance",
    message:
      "Could you give us a Grab booth at the entrance? A staffed booth is how guests find us on the day.",
    deliverable: "Space for a Grab booth at the entrance",
    due: { from: "start", days: 0 },
  },
  "booth-entrance": {
    id: "booth-entrance",
    label: "Booth at the entrance",
    message:
      "Happy with the booth — could we place it at the entrance so every guest walks past it?",
    deliverable: "Grab booth placed at the entrance",
    due: { from: "start", days: 0 },
  },
  logo: {
    id: "logo",
    label: "Logo on materials",
    message: "Could the Grab logo go on your posters, tickets and event page?",
    deliverable: "Grab logo on posters, tickets and the event page",
    due: { from: "start", days: -14 },
  },
  stage: {
    id: "stage",
    label: "Stage mention",
    message:
      "Could the host mention the Grab promo from the stage? That is what drives rides home.",
    deliverable: "Stage mention of the Grab promo",
    due: { from: "start", days: 0 },
  },
  social: {
    id: "social",
    label: "Social post",
    message:
      "Could you add one post about the Grab partnership to your channels before the event?",
    deliverable: "One social media post about the partnership",
    due: { from: "start", days: -7 },
  },
  attendance: {
    id: "attendance",
    label: "Attendance report",
    message:
      "Could you share the final attendance numbers afterwards? It helps us size the next partnership.",
    deliverable: "Attendance report with photos of the Grab booth and logo",
    due: { from: "end", days: 14 },
  },
  "first-call": {
    id: "first-call",
    label: "First call on the next event",
    message:
      "If this goes well, would you talk to us first about the next event you run?",
    deliverable: "First call for Grab on your next event",
    due: { text: "within 12 months" },
  },
};

export const askById = (id: string): CounterAsk | undefined => ASKS[id];

/** The asks worth making for this proposal, most valuable first. */
export function counterAsks(p: Proposal): CounterAsk[] {
  const asks: CounterAsk[] = [];

  if (!p.visibility.includes("booth")) asks.push(ASKS["add-booth"]!);
  else if (p.boothSpot !== "Entrance") asks.push(ASKS["booth-entrance"]!);

  if (!p.visibility.includes("logo")) asks.push(ASKS.logo!);
  if (!p.visibility.includes("announcement")) asks.push(ASKS.stage!);
  if (!p.visibility.includes("social")) asks.push(ASKS.social!);

  // Asked every time: the report feeds the next estimate, and first call is
  // how a one-off becomes a partner Grab can lock in.
  asks.push(ASKS.attendance!, ASKS["first-call"]!);
  return asks;
}
