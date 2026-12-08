import type { ProposalStatus } from "../types/proposal";

export type StatusTone = "brand" | "warn" | "info" | "muted";

export interface StatusView {
  label: string;
  tone: StatusTone;
}

/** How Grab's internal team sees a proposal's state. */
export const staffStatus: Record<ProposalStatus, StatusView> = {
  new: { label: "Needs review", tone: "warn" },
  negotiating: { label: "Negotiating", tone: "info" },
  approved: { label: "Approved", tone: "brand" },
  rejected: { label: "Declined", tone: "muted" },
};

/** The same state, worded for the organizer who submitted it. */
export const organizerStatus: Record<ProposalStatus, StatusView> = {
  new: { label: "Under review", tone: "warn" },
  negotiating: { label: "In discussion", tone: "info" },
  approved: { label: "Approved", tone: "brand" },
  rejected: { label: "Not selected", tone: "muted" },
};

/** The four stages an application moves through, for the Track tab. */
export const trackStages = ["Submitted", "In review", "Decision", "Promo codes"];

export interface TrackProgress {
  /** How many of the four stages are complete. */
  reached: number;
  /** What the organizer is waiting on, or what just happened. */
  caption: string;
  /** A closed application stops advancing. */
  closed: boolean;
}

export function trackProgress(
  status: ProposalStatus,
  hasPromo: boolean
): TrackProgress {
  switch (status) {
    case "new":
      return { reached: 2, caption: "Grab is reviewing your proposal", closed: false };
    case "negotiating":
      return { reached: 2, caption: "Grab replied — check the chat", closed: false };
    case "approved":
      return hasPromo
        ? { reached: 4, caption: "Codes claimed — share them with guests", closed: false }
        : { reached: 3, caption: "Approved — claim your promo codes", closed: false };
    case "rejected":
      return { reached: 3, caption: "Not selected this time", closed: true };
  }
}
