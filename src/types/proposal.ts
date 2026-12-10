export type ProposalStatus = "new" | "negotiating" | "approved" | "rejected";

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

/**
 * Review lane. The team sees dozens of proposals a day, so the cheap,
 * clearly-fitting ones must not queue behind the year-long negotiations.
 */
export type ReviewTrack = "fast" | "standard" | "strategic";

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

export interface Promo {
  code: string;
  discount: string;
  quantity: number;
  redeemed: number;
  /** When the partnership team issued the codes. */
  issuedAt?: number;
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
  keyAsk: string;         // "Promo codes for attendees"
  /** In-kind codes requested — what the partnership actually costs Grab. */
  codesNeeded: number;
  inReturn: string;       // "Booth + logo on banners"
  visibility: string[];   // ["booth", "logo", "banner"]
  /** Where the Grab booth stands, when one is offered. */
  boothSpot?: string;
  cadence: Cadence;
  attachment: Attachment;
  /** When someone on the team opened the deck — blank means nobody has. */
  deckReadAt?: number;
  status: ProposalStatus;
  /** Milliseconds since epoch — drives "waiting N days" in the queue. */
  submittedAt: number;
  isMine?: boolean;       // true = submitted by the organizer in this demo
  promo?: Promo;          // set when the partnership team issues codes
  scores?: Scores;
}
