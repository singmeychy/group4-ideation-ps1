import { mayHaveSession, refreshOnce } from "@/shared/api/api";
import { fetchMe } from "@/features/auth/authApi";
import { ORGANIZER, STAFF, type Account } from "@/features/auth/account";
import type { Role, StaffRole } from "@/features/auth/roles";

/**
 * Who is signed in, and therefore what they may open.
 *
 * The two portals are separate products that happen to share a codebase: the
 * organizer's Event Partner Portal at `/` and the internal admin console at
 * `/admin`. The address decides which sign-in you are shown, and a session
 * belongs to exactly one portal — so no screen anywhere switches between
 * roles. You sign out and sign in at the other address.
 *
 * The session is no longer something this app decides. The API issues the
 * tokens, `shared/api/api.ts` handles them, and the role on it comes from the account row
 * on the server — read fresh, so access taken away there is access gone here.
 */
export interface Session {
  role: Role;
  account: Account;
}

/** The admin console has its own address; everything else is the organizer portal. */
export const ADMIN_PATH = "/admin";

/** Which portal an address asks for. */
export function portalFromPath(path?: string): Role {
  const here = path ?? (typeof window === "undefined" ? "/" : window.location.pathname);
  return here.replace(/\/+$/, "").toLowerCase() === ADMIN_PATH ? "staff" : "organizer";
}

/** The address a role's portal lives at, keeping any ?view= on the URL. */
export function pathForRole(role: Role): string {
  const query = typeof window === "undefined" ? "" : window.location.search;
  return (role === "staff" ? ADMIN_PATH : "/") + query;
}

/**
 * The single access rule: a session may open its own portal and nothing else.
 * Checked on every render, not only at the door, so a pasted link or a Back
 * button cannot land someone in the other portal.
 *
 * This is the app's own check, and it is not the one that matters — the API
 * enforces the same rule on every request, because a guard in a browser is a
 * convenience, not a boundary. It is here so the wrong portal says so plainly
 * instead of rendering empty screens full of 403s.
 */
export const canOpen = (session: Session | null, portal: Role): boolean =>
  session !== null && session.role === portal;

/** The demo identities, still used for placeholder text at the door. */
export const accountFor = (role: Role): Account => (role === "staff" ? STAFF : ORGANIZER);

/**
 * The session this browser already has, if any.
 *
 * A page load starts with no access token, so it trades the refresh cookie
 * for one and asks the API whose it is. A browser that never signed in goes
 * straight to the door without a round trip.
 */
export async function restoreSession(): Promise<Session | null> {
  if (!mayHaveSession()) return null;
  // Unreachable counts as signed out for now; the next load asks again.
  if (!(await refreshOnce().catch(() => false))) return null;
  const me = await fetchMe();
  if (!me) return null;
  return { role: me.role, account: toAccount(me.account) };
}

/** The API's account, in the shape the screens already render. */
export function toAccount(account: {
  name: string;
  org: string;
  email: string;
  phone?: string;
  role: string;
  staffRole?: StaffRole;
  mustChangePassword?: boolean;
}): Account {
  return {
    name: account.name,
    // Blank for an account created through Google, which says nothing about
    // which organisation someone runs events for. Shown as a dash for the
    // same reason as the phone: the screens render a string, not a gap.
    org: account.org || "—",
    email: account.email,
    // The organizer's phone is optional on the server; the profile button has
    // always shown a string, so an account without one shows an em dash.
    phone: account.phone ?? "—",
    role: account.role,
    staffRole: account.staffRole,
    mustChangePassword: account.mustChangePassword,
  };
}
