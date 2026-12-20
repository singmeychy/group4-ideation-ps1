/**
 * The two portals this build serves. A role is also an address: the organizer
 * portal at `/`, the partnership console at `/console`. See lib/session.ts for
 * the rule that keeps one account out of the other's screens.
 */
export type Role = "organizer" | "staff";

/**
 * How the organizer portal is being shown. The same screens either way; a
 * shared `?view=desktop` link opens the browser layout instead of the phone.
 */
export type Device = "phone" | "desktop";
