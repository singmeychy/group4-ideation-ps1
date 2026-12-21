import type { IconName } from "../components/Icon";

/** The screens the Grab team console is made of. */
export type StaffSection =
  | "overview"
  | "proposals"
  | "approvals"
  | "agreements"
  | "messages"
  | "calculator"
  | "model";

/**
 * The sections in the order the rail lists them. Kept out of the rail's own
 * file so the header can name the current one without importing a component.
 */
export const STAFF_SECTIONS: { id: StaffSection; label: string; icon: IconName }[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "proposals", label: "Proposals", icon: "clipboard" },
  { id: "approvals", label: "Approvals", icon: "shield" },
  { id: "agreements", label: "Agreements", icon: "file" },
  { id: "messages", label: "Messages", icon: "chat" },
  { id: "calculator", label: "Offers", icon: "calculator" },
  { id: "model", label: "Value model", icon: "chart" },
];

/** What a section is called, for the header above the page. */
export const sectionLabel = (section: StaffSection) =>
  STAFF_SECTIONS.find((s) => s.id === section)!.label;
