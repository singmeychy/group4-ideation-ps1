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
 * The signed-in organizer is always Grab-green, rather than taking the
 * colour the avatar picks from a name: it is the one account in the app.
 */
export const ME_TONE = "bg-brand-soft text-brand-dark";
