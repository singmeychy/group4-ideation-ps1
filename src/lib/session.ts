import { ORGANIZER, STAFF, type Account } from "./account";
import type { Role } from "./roles";

/**
 * Who is signed in, and therefore what they may open.
 *
 * The two portals are separate products that happen to share a codebase: the
 * organizer mini app and the internal partnership console. A session belongs
 * to exactly one of them, so there is no screen anywhere that can switch
 * between roles — you sign out and sign in as someone else.
 */
export interface Session {
  role: Role;
  account: Account;
}

/** The console has its own address; everything else is the organizer portal. */
export const CONSOLE_PATH = "/console";

/** Which portal an address asks for. */
export function portalFromPath(path?: string): Role {
  const here = path ?? (typeof window === "undefined" ? "/" : window.location.pathname);
  return here.replace(/\/+$/, "").toLowerCase() === CONSOLE_PATH ? "staff" : "organizer";
}

/** The address a role's portal lives at, keeping any ?view= on the URL. */
export function pathForRole(role: Role): string {
  const query = typeof window === "undefined" ? "" : window.location.search;
  return (role === "staff" ? CONSOLE_PATH : "/") + query;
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
    const role = (JSON.parse(raw) as { role?: unknown }).role;
    if (role !== "staff" && role !== "organizer") return null;
    return { role, account: accountFor(role) };
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) window.sessionStorage.setItem(KEY, JSON.stringify({ role: session.role }));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // A browser with storage switched off still works; it just forgets on reload.
  }
}
