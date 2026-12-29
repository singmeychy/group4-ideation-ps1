import type { IconName } from "@/shared/ui/Icon";

/** The screens the Grab team console is made of. */
export type StaffSection =
  | "overview"
  | "proposals"
  | "approvals"
  | "agreements"
  | "messages"
  | "calculator"
  | "team";

/**
 * The sections in the order the rail lists them. Kept out of the rail's own
 * file so the header can name the current one without importing a component.
 */
export const STAFF_SECTIONS: {
  id: StaffSection;
  label: string;
  icon: IconName;
  superAdminOnly?: boolean;
}[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "proposals", label: "Proposals", icon: "clipboard" },
  { id: "approvals", label: "Approvals", icon: "shield" },
  { id: "agreements", label: "Agreements", icon: "file" },
  { id: "messages", label: "Messages", icon: "chat" },
  { id: "calculator", label: "Offers", icon: "calculator" },
  { id: "team", label: "User roles", icon: "users", superAdminOnly: true },
];

/** What a section is called, for the header above the page. */
export const sectionLabel = (section: StaffSection) =>
  STAFF_SECTIONS.find((s) => s.id === section)!.label;
