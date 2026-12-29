import { api } from "@/shared/api/api";
import type { StaffRole } from "@/features/auth/roles";

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  title: string;
  org: string;
  staffRole: StaffRole;
  createdAt: string;
  lastActiveAt: string | null;
}

export const listStaffUsers = (): Promise<StaffUser[]> =>
  api<StaffUser[]>("/staff/users");

/** Creates a regular Grab console Admin account (only one Super Admin exists). */
export const createStaffUser = (input: {
  name: string;
  email: string;
  password: string;
  title?: string;
}): Promise<StaffUser> =>
  api<StaffUser>("/staff/users", {
    method: "POST",
    body: input,
  });

export const updateStaffUser = (
  id: string,
  input: {
    name?: string;
    email?: string;
    title?: string;
    password?: string;
  },
): Promise<StaffUser> =>
  api<StaffUser>(`/staff/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });

export const deleteStaffUser = (id: string): Promise<{ deleted: true }> =>
  api<{ deleted: true }>(`/staff/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
