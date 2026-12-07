export type ProposalStatus = "new" | "negotiating" | "approved" | "rejected";

export interface Scores {
  audienceFit: number;    // 0-100
  ridePotential: number;
  visibility: number;
  mutualBenefit: number;
  longTerm: number;
}

export interface Promo {
  code: string;
  discount: string;
  quantity: number;
  redeemed: number;
}

export interface Proposal {
  id: string;
  eventName: string;
  contactEmail: string;
  date: string;           // "2026-12-20"
  location: string;
  audienceType: string;   // "University students"
  audienceSize: number;
  keyAsk: string;         // "Promo codes for attendees"
  inReturn: string;       // "Booth + logo on banners"
  visibility: string[];   // ["booth", "logo", "banner"]
  attachmentName?: string;
  status: ProposalStatus;
  isMine?: boolean;       // true = submitted by the organizer in this demo
  promo?: Promo;          // set when the organizer claims codes
  scores?: Scores;
}