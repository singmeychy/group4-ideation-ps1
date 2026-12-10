import type { Cadence, PartnerKind, Proposal, ReviewTrack } from "../types/proposal";
import type { IconName } from "../components/Icon";
import type { ScoringConfig } from "./scoring";

/* ------------------------------------------------------------ Partner kind
 * Grab does not only sponsor event organisers. A KOL wedding or a shop
 * opening can still reach the right riders, so the form asks up front and
 * the review model treats each kind differently.
 */

export interface KindView {
  label: string;
  /** Tighter wording for the chip grid on a phone. */
  short: string;
  icon: IconName;
  /** Baseline rider overlap, before the audience answers adjust it. */
  fit: number;
  /** How likely guests are to need a ride to and from it. */
  ride: number;
  /**
   * How often this kind of thing recurs. The form no longer asks, so the
   * long-term score starts from the nature of the event and the reviewer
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
  other: { label: "Something else", short: "Something else", icon: "grid", cadence: "first", fit: 55, ride: 60 },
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

/* ------------------------------------------------------------ Review track
 * The bottleneck is volume, not difficulty: most proposals are small in-kind
 * asks that should clear in minutes. Splitting the queue keeps those from
 * waiting behind the handful of long strategic negotiations.
 */

export interface TrackView {
  label: string;
  tone: "brand" | "info" | "warn" | "muted";
  sla: string;
  note: string;
}

export const TRACKS: Record<ReviewTrack, TrackView> = {
  fast: {
    label: "Fast track",
    tone: "brand",
    sla: "Decide today",
    note: "Small in-kind ask — decide without booking a meeting.",
  },
  standard: {
    label: "Standard",
    tone: "info",
    sla: "2 weeks",
    note: "Mid-sized ask — usually worth one round of negotiation.",
  },
  strategic: {
    label: "Strategic",
    tone: "warn",
    sla: "2–3 months",
    note: "Large commitment — needs sign-off and a longer discussion.",
  },
};

/** Which lane a proposal falls in, against the admin's current thresholds. */
export function reviewTrack(p: Proposal, cfg: ScoringConfig): ReviewTrack {
  if (p.codesNeeded >= cfg.strategicMinCodes || p.audienceSize >= cfg.strategicMinAudience)
    return "strategic";
  if (p.codesNeeded <= cfg.fastMaxCodes && p.audienceSize <= cfg.fastMaxAudience)
    return "fast";
  return "standard";
}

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

/**
 * The organizer no longer states a code volume — they just ask for promo
 * codes — so Grab proposes one from the crowd size: roughly a quarter of
 * guests, which is the share that typically rides. The reviewer can still
 * negotiate it up or down in the chat.
 */
export function suggestedCodes(audienceSize: number): number {
  return Math.max(50, Math.round(audienceSize / 4 / 50) * 50);
}

/** Roughly what the in-kind sponsorship costs Grab, for the exchange view. */
export const codeValue = (codes: number) => codes * 2;

export const daysWaiting = (p: Proposal) =>
  Math.max(0, Math.floor((Date.now() - p.submittedAt) / 86_400_000));

/* ------------------------------------------------------------ Counter-asks
 * "What can Grab ask from them back?" — the gaps a reviewer would otherwise
 * have to spot by hand, turned into ready lines to send.
 */

export interface CounterAsk {
  label: string;
  message: string;
}

export function counterAsks(p: Proposal): CounterAsk[] {
  const asks: CounterAsk[] = [];

  if (!p.visibility.includes("booth")) {
    asks.push({
      label: "Add a Grab booth",
      message:
        "Could you give us a Grab booth at the event? A staffed booth is how guests find us on the day.",
    });
  } else if (!p.boothSpot || p.boothSpot === "Not decided yet") {
    asks.push({
      label: "Booth at the entrance",
      message:
        "Happy with the booth — could we place it at the entrance so every guest walks past it?",
    });
  }

  if (!p.visibility.includes("social")) {
    asks.push({
      label: "Social post",
      message:
        "Could you add one post about the Grab partnership to your channels before the event?",
    });
  }

  if (!p.visibility.includes("announcement")) {
    asks.push({
      label: "Stage mention",
      message:
        "Could the host mention the Grab promo code from the stage? That is what drives redemptions.",
    });
  }

  asks.push({
    label: "First call on the next event",
    message:
      p.cadence === "first"
        ? "If this goes well, would you talk to us first about any event you run next?"
        : "You run events regularly — can we agree Grab gets first call on the next two?",
  });

  asks.push({
    label: "Share the guest list size",
    message:
      "Could you share the final attendance numbers afterwards? It helps us size the next partnership.",
  });

  return asks;
}
