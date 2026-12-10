import type { ProposalStatus } from "../types/proposal";

export type StatusTone = "brand" | "warn" | "info" | "danger" | "muted";

export interface StatusView {
  label: string;
  tone: StatusTone;
}

/** How Grab's internal team sees a proposal's state. */
export const staffStatus: Record<ProposalStatus, StatusView> = {
  new: { label: "Needs review", tone: "warn" },
  negotiating: { label: "Negotiating", tone: "info" },
  approved: { label: "Approved", tone: "brand" },
  rejected: { label: "Declined", tone: "danger" },
};

/** The same state, worded for the organizer who submitted it. */
export const organizerStatus: Record<ProposalStatus, StatusView> = {
  new: { label: "Under review", tone: "warn" },
  negotiating: { label: "In discussion", tone: "info" },
  approved: { label: "Approved", tone: "brand" },
  rejected: { label: "Not selected", tone: "muted" },
};

/**
 * The four stages an application moves through, for the Track tab.
 * The third one is named after the outcome, because "Decision" tells an
 * organizer whose answer already came back nothing they do not know.
 */
export const trackStages = (status: ProposalStatus): string[] => [
  "Submitted",
  "In review",
  status === "rejected" ? "Decision" : "Approved",
  "Codes issued",
];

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
        ? { reached: 4, caption: "Codes issued — share them with guests", closed: false }
        : { reached: 3, caption: "Approved — Grab is preparing your codes", closed: false };
    case "rejected":
      return { reached: 3, caption: "Not selected this time", closed: true };
  }
}
