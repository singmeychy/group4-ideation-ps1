import type { CashForecast, Forecast } from "@/features/proposals/proposalsApi";

/**
 * Where a proposal is in the partnership workflow:
 *
 *   submitted → in_review → offer_sent → offer_accepted → pending_approval
 *   → approved → agreement_sent → signed
 *
 * An organizer who proposes changes moves it to organizer_countered, which is
 * back in the review queue. pending_approval and approved are internal — the
 * organizer only ever sees "Grab is finalising". Any open stage can end in
 * declined.
 */
export type ProposalStatus =
  | "submitted"
  | "in_review"
  | "offer_sent"
  | "offer_accepted"
  | "organizer_countered"
  | "pending_approval"
  | "approved"
  | "agreement_sent"
  | "signed"
  | "declined";

/**
 * Grab partners with more than event organisers — a KOL wedding or a small
 * shop opening can still put Grab in front of the right riders.
 */
export type PartnerKind =
  | "career-fair"
  | "school"
  | "festival"
  | "corporate"
  | "kol"
  | "wedding"
  | "other";

/** How often this partner runs something — the long-term lock-in signal. */
export type Cadence = "first" | "yearly" | "quarterly" | "monthly";

/** Which Grab service the promo is for. Only rides are offered today. */
export type GrabService = "ride" | "food" | "mart";

/** The sponsorship package the organizer is asking Grab to take. */
export type SponsorTier = "in_kind" | "bronze" | "silver" | "gold" | "platinum" | "diamond";

export const SPONSOR_TIERS: { id: SponsorTier; label: string }[] = [
  { id: "in_kind", label: "In-kind" },
  { id: "bronze", label: "Bronze" },
  { id: "silver", label: "Silver" },
  { id: "gold", label: "Gold" },
  { id: "platinum", label: "Platinum" },
  { id: "diamond", label: "Diamond" },
];

export interface Scores {
  audienceFit: number;    // 0-100
  ridePotential: number;
  visibility: number;
  mutualBenefit: number;
  longTerm: number;
}

/** The deck the organizer attached. Submitting without one is not allowed. */
export interface Attachment {
  name: string;
  /** Bytes — shown as "2.4 MB" so a reviewer knows what they are opening. */
  size: number;
  /**
   * Object URL for the file the organizer picked, so the team can open the
   * real document. Seeded demo proposals have no file behind them.
   */
  url?: string;
}

/**
 * The promo scheme Grab offers. The portal recommends it and puts it in the
 * agreement; it never creates codes — Grab does that in its own systems.
 */
export interface PromoScheme {
  /** One of DISCOUNTS in lib/promo.ts. */
  discountId: string;
  codes: number;
  /** ISO dates — the event dates, one day either side. */
  validFrom: string;
  validTo: string;
  rideArea: string;
  /** Codes one rider may use. */
  perUser: number;
  /** Share of codes expected to be used, learned from similar past deals. */
  useRate: number;
  /** USD an average used code costs, when a forecast worked it out. */
  avgDiscount?: number;
  /** USD of cash sponsorship, on its own or beside the codes. */
  cash?: number;
}

/** The terms on the table — recommended by the AI, edited and sent by staff. */
export interface OfferTerms {
  /** The total budget in USD: the cash and what the codes should cost. */
  value: number;
  scheme: PromoScheme;
  /** Counter-ask ids — what Grab asks back (see counterAsks in partner.ts). */
  asks: string[];
  /** Anything else Grab provides in kind, one item per line. */
  inKind: string[];
}

export interface Offer extends OfferTerms {
  /** The counterproposal message as it was sent. */
  message: string;
  sentAt: number;
  /** 1 for the first offer, 2 after the organizer's first counter, … */
  round: number;
  /** Staff only: the forecast as it was when this was sent. Missing on older offers. */
  forecast?: { guests: number; at: number; promo: Forecast | null; cash: CashForecast };
}

/** What the organizer sent back instead of accepting. */
export interface Counter {
  changes: string[];
  message: string;
  at: number;
}

export interface AgreementSection {
  id: string;
  title: string;
  body: string;
}

export interface Agreement {
  sections: AgreementSection[];
  generatedAt: number;
  /** A person read the AI draft. Editing again clears it. */
  reviewedAt?: number;
  sentAt?: number;
  signedAt?: number;
  /** The full name the organizer typed to sign. */
  signedBy?: string;
  /** The agreement document staff uploaded. */
  file?: Attachment;
}

/** One code type in Grab's redemption report. */
export interface ReportRow {
  /** As the report prints it. */
  label: string;
  /** Null when it is not a code type the forecast knows. */
  discountId: string | null;
  issued: number;
  claimed: number;
  /** USD the claimed codes cost Grab. */
  cost: number;
}

/** What actually happened, from the redemption report of a signed event. */
export interface Results {
  attendance?: number;
  codesUsed: number;
  newUsers?: number;
  enteredAt: number;
  report?: { name: string; url?: string; rows: ReportRow[] };
}

export interface StatusChange {
  status: ProposalStatus;
  at: number;
}

export interface Proposal {
  id: string;
  eventName: string;
  partnerKind: PartnerKind;
  contactEmail: string;
  date: string;           // start, "2026-12-20"
  /** Last day, when the event runs longer than one. */
  endDate?: string;
  location: string;
  audienceType: string;   // "University students"
  audienceSize: number;
  /** The confirmed groups, from the fixed five the forecast matches on. */
  audiences?: string[];
  keyAsk: string;         // "Promo codes for guests"
  /** Codes the organizer's ask implies — a starting point, not the offer. */
  codesNeeded: number;
  inReturn: string;       // "Booth + logo on banners"
  visibility: string[];   // ["booth", "logo", "banner"]
  /** Where the Grab booth stands, when one is offered. */
  boothSpot?: string;
  cadence: Cadence;
  service?: GrabService;
  /** Sponsorship type the organizer picked, if any. */
  sponsorTier?: SponsorTier;
  attachment: Attachment;
  /**
   * The proposal in the organizer's own words. AI drafts it from their
   * answers; they rewrite it on the review step before sending, so this is
   * the one field the team can read as prose rather than fields.
   */
  summary?: string;
  /** When someone on the team opened the deck — blank means nobody has. */
  deckReadAt?: number;
  status: ProposalStatus;
  /** Every status the proposal has passed through, oldest first. */
  history: StatusChange[];
  /** Milliseconds since epoch — drives "waiting N days" in the queue. */
  submittedAt: number;
  isMine?: boolean;       // true = submitted by the organizer in this demo
  scores?: Scores;
  /** Staff only: the guest count the offer is sized on, when not the proposal's. */
  offerGuests?: number;
  offer?: Offer;
  counter?: Counter;
  /** Internal only: why approval sent the offer back. Never shown to the organizer. */
  sentBackNote?: string;
  agreement?: Agreement;
  results?: Results;
}
