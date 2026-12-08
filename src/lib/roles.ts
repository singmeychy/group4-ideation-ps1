import type { IconName } from "../components/Icon";

export type Role = "organizer" | "staff";

export interface RoleView {
  id: Role;
  label: string;
  icon: IconName;
}

export const roleViews: RoleView[] = [
  {
    id: "organizer",
    label: "Organizer",
    icon: "clipboard",
  },
  {
    id: "staff",
    label: "Grab team",
    icon: "chart",
  },
];
