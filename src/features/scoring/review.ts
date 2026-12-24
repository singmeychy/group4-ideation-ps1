import type { Proposal } from "@/types/proposal";
import { VISIBILITY_LABELS } from "@/shared/domain/partner";

/**
 * The AI's first check for a reviewer: is the organizer who they say they
 * are? Mock — made-up sources — and labelled so a reviewer knows to check
 * it against the deck.
 */

/** "a, b and c" */
export function listing(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** What the organizer offers, in words, booth spot included. */
export function offeredItems(p: Proposal): string[] {
  return p.visibility.map((v) => {
    const label = VISIBILITY_LABELS[v] ?? v;
    if (v === "booth" && p.boothSpot && p.boothSpot !== "Not decided yet") {
      return `${label} (${p.boothSpot.toLowerCase()})`;
    }
    return label;
  });
}

/* --------------------------------------------------------- Organizer check */

export type CheckStatus = "found" | "unclear" | "not-found";

export interface Check {
  label: string;
  status: CheckStatus;
  detail: string;
  /** A made-up source, so the demo shows where a real check would look. */
  source: string;
}

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function organizerChecks(p: Proposal): Check[] {
  const domain = p.contactEmail.split("@")[1] ?? "organizer.com";
  const slug = p.eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const h = hash(p.id + p.eventName);
  const venue = p.location.split(",").pop()?.trim() || p.location;

  return [
    h % 5 === 0
      ? {
          label: "Event page found",
          status: "unclear",
          detail: "A page exists, but its dates differ from the deck",
          source: `facebook.com/events/${slug}`,
        }
      : {
          label: "Event page found",
          status: "found",
          detail: "Public page lists the same dates and venue",
          source: `${domain}/events/${slug}`,
        },
    p.location.includes(",")
      ? {
          label: "Venue confirmed",
          status: "found",
          detail: `${venue} is a listed venue that hosts events`,
          source: `Google Maps · ${venue}`,
        }
      : {
          label: "Venue confirmed",
          status: "unclear",
          detail: "Only a venue name — the city is not stated",
          source: "Google Maps · no exact match",
        },
    p.cadence === "first"
      ? {
          label: "Past events",
          status: "not-found",
          detail: "No earlier events found for this organizer",
          source: `${domain} · event archive`,
        }
      : {
          label: "Past events",
          status: "found",
          detail: `${2 + (h % 3)} earlier events since 2023`,
          source: `${domain} · event archive`,
        },
  ];
}

/** The questions to ask when a check came back unclear or empty. */
export function missingInfoQuestions(p: Proposal): string[] {
  const asks = organizerChecks(p)
    .filter((c) => c.status !== "found")
    .map((c) => {
      switch (c.label) {
        case "Event page found":
          return "a link to the event page";
        case "Venue confirmed":
          return "the full venue address";
        default:
          return "any events you have run before";
      }
    });
  return asks.length ? asks : ["the expected guest numbers per day", "a run sheet for the day"];
}
