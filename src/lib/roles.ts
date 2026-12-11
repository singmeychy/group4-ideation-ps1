import type { IconName } from "../components/Icon";

export type Role = "organizer" | "staff";

export interface RoleView {
  id: Role;
  label: string;
  icon: IconName;
}

export const roleViews: RoleView[] = [
  { id: "organizer", label: "Organizer", icon: "clipboard" },
  { id: "staff", label: "Grab team", icon: "chart" },
];

/**
 * Which door the organizer came through. Demo furniture: the portal is the
 * same either way, and the real organizer only ever sees one of them.
 */
export type Device = "phone" | "desktop";

export const deviceViews: { id: Device; label: string; icon: IconName }[] = [
  { id: "phone", label: "In Grab", icon: "phone" },
  { id: "desktop", label: "Browser", icon: "monitor" },
];
