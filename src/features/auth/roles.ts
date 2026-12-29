/**
 * The two portals this build serves. A role is also an address: the organizer
 * portal at `/`, the partnership console at `/console`. See lib/session.ts for
 * the rule that keeps one account out of the other's screens.
 */
export type Role = "organizer" | "staff";

/** Permission level inside the Grab team console. */
export type StaffRole = "admin" | "super_admin";
