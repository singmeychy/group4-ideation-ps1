import { ORGANIZER, STAFF, type Account } from "./account";
import type { Role } from "./roles";

/**
 * Who is signed in, and therefore what they may open.
 *
 * The two portals are separate products that happen to share a codebase: the
 * organizer's Event Partner Portal at `/` and the internal admin console at
 * `/admin`. The address decides which sign-in you are shown, and a session
 * belongs to exactly one portal — so no screen anywhere switches between
 * roles. You sign out and sign in at the other address.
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
 */
export const canOpen = (session: Session | null, portal: Role): boolean =>
  session !== null && session.role === portal;

export const accountFor = (role: Role): Account => (role === "staff" ? STAFF : ORGANIZER);

/* ------------------------------------------------------------------ Storage
 * Per tab, so the console and the organizer portal can be open side by side
 * as two different people — which is also the quickest way to see the rule
 * working.
 */

const KEY = "grab-partnership-session";

export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { role?: unknown; account?: Partial<Account> };
    const role = saved.role;
    if (role !== "staff" && role !== "organizer") return null;
    // An organizer may have registered, so their details are their own — the
    // number they signed in with is the one that must survive a reload. The
    // console's reviewer is fixed, and is read back from the one definition.
    const stored = saved.account;
    const account =
      role === "organizer" && stored?.name && stored.phone
        ? { ...ORGANIZER, ...stored, name: stored.name, phone: stored.phone }
        : accountFor(role);
    return { role, account };
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) window.sessionStorage.setItem(KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // A browser with storage switched off still works; it just forgets on reload.
  }
}
