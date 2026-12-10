import type { IconName } from "../components/Icon";

export type Role = "organizer" | "staff";

export interface RoleView {
  id: Role;
  label: string;
  /** For a phone-width header. */
  short: string;
  icon: IconName;
}

export const roleViews: RoleView[] = [
  {
    id: "organizer",
    label: "Organizer portal",
    short: "Organizer",
    icon: "clipboard",
  },
  {
    id: "staff",
    label: "Grab partnership team",
    short: "Grab team",
    icon: "chart",
  },
];
