/**
 * Who is signed in to the mini app. Partnership runs inside Grab, so the
 * organizer never signs in again — the portal inherits the Grab account and
 * shows it back to them, which is the whole reason the profile button exists.
 */
export interface Account {
  name: string;
  /** The organisation they propose on behalf of. */
  org: string;
  /** The address every proposal in the demo is sent from. */
  email: string;
  phone: string;
  /** What the portal lets this account do, in their words. */
  role: string;
}

export const ORGANIZER: Account = {
  name: "Dara Chea",
  org: "Brightstage Events",
  email: "events@brightstage.asia",
  phone: "+855 12 345 678",
  role: "Event organizer",
};

/**
 * The Grab side is the opposite case: the console is an internal tool, so a
 * reviewer signs in, and the demo needs one real-looking staff identity.
 */
export const STAFF: Account = {
  name: "Lina Sok",
  org: "Grab Cambodia",
  email: "lina.sok@grab.com",
  phone: "+855 77 889 900",
  role: "Partnership reviewer",
};

/** The code the Grab app "sends" the organizer when they sign in. */
export const GRAB_DEMO_OTP = "4821";

/** Only work addresses reach the console. */
export const STAFF_DOMAIN = "grab.com";

/** The credentials the demo accepts, filled in so no demo stalls at the door. */
export const STAFF_DEMO_PASSWORD = "grab1234";
export const STAFF_DEMO_CODE = "12345";

/**
 * The signed-in organizer is always Grab-green, rather than taking the
 * colour the avatar picks from a name: it is the one account in the app.
 */
export const ME_TONE = "bg-brand-soft text-brand-dark";
