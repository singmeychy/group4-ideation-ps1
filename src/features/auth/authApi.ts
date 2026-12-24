import { api, storeTokens, type TokenPair } from "@/shared/api/api";
import type { Account } from "@/features/auth/account";
import type { Role } from "@/features/auth/roles";

/**
 * The auth endpoints, as this app uses them.
 *
 * Both portals end the same way: a token pair, stored here so no screen has
 * to think about tokens. What differs is how identity is proved — an
 * organizer signs in with a password, console staff need a code on top of
 * theirs. Organizers meet a code once, when the account is created.
 */

interface SignInResponse extends TokenPair {
  refreshTokenExpiresAt: string;
  account: Account & { id: string };
}

/** What `/auth/me` answers: which portal, and what the profile button shows. */
export interface Me {
  role: Role;
  account: Account & { id: string };
}

/** Stores the pair and hands back the account, so callers never see tokens. */
function keep(result: SignInResponse): Me["account"] {
  storeTokens({
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
  });
  return result.account;
}

/* --------------------------------------------------------------- Organizer */

/**
 * An address and a password, and that is the whole of it. No second factor on
 * this side — the console keeps one, because it can move money.
 *
 * Throws `ApiError` with `code === "EMAIL_NOT_VERIFIED"` and status 403 when
 * the password is right but the address was never confirmed, which is the
 * portal's cue to show the code step rather than an error.
 */
export async function signInOrganizer(
  email: string,
  password: string,
): Promise<Me["account"]> {
  return keep(
    await api<SignInResponse>("/auth/organizer/sign-in", {
      method: "POST",
      body: { email, password },
      anonymous: true,
    }),
  );
}

/**
 * Creates the account and emails a code. No tokens.
 *
 * The account exists after this but cannot sign in: `verifyOrganizerEmail`
 * is what opens it. 409 means the address is already taken by an account
 * that has been confirmed; an unconfirmed one is simply replaced, and a
 * fresh code goes out.
 */
export const registerOrganizer = (input: {
  name: string;
  org: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ email: string; verificationSent: true }> =>
  api("/auth/organizer/register", {
    method: "POST",
    body: input,
    anonymous: true,
  });

/**
 * Spends the registration code, which lets the account sign in.
 *
 * Still no tokens: the portal hands over to the sign-in form, so the password
 * gets used once while it is fresh in mind.
 */
export const verifyOrganizerEmail = (
  email: string,
  code: string,
): Promise<{ verified: true; email: string }> =>
  api("/auth/organizer/verify-email", {
    method: "POST",
    body: { email, code },
    anonymous: true,
  });

/**
 * Another registration code. Always succeeds, even for an address with no
 * account, so that asking is not a way to find out who is registered — which
 * means a "sent" here is not a promise that a mail went anywhere.
 */
export const resendOrganizerCode = (email: string): Promise<{ sent: true }> =>
  api("/auth/organizer/resend-code", {
    method: "POST",
    body: { email },
    anonymous: true,
  });

/**
 * Finishes Google's sign-in on the API, which is the only side that can.
 *
 * The ID token means nothing until a server checks its signature and who it
 * was issued for; this just carries it. A first sign-in creates the organizer
 * account, so there is no separate "register with Google".
 */
export async function signInWithGoogle(
  credential: string,
): Promise<Me["account"]> {
  return keep(
    await api<SignInResponse>("/auth/google", {
      method: "POST",
      body: { credential },
      anonymous: true,
    }),
  );
}

/* ------------------------------------------------------------------- Staff */

/** Checks the password and emails the second factor. 401 if it is wrong. */
export const requestStaffCode = (
  email: string,
  password: string,
): Promise<void> =>
  api("/auth/staff/request-code", {
    method: "POST",
    body: { email, password },
    anonymous: true,
  });

export async function signInStaff(
  email: string,
  password: string,
  code: string,
): Promise<Me["account"]> {
  return keep(
    await api<SignInResponse>("/auth/staff/sign-in", {
      method: "POST",
      body: { email, password, code },
      anonymous: true,
    }),
  );
}

/* ------------------------------------------------------------------- Both */

/** The signed-in account, or null when the stored tokens are no longer good. */
export async function fetchMe(): Promise<Me | null> {
  try {
    return await api<Me>("/auth/me");
  } catch {
    return null;
  }
}

/**
 * Ends this sign-in on the server, then locally.
 *
 * The local half runs even if the call fails: someone who clicked sign out
 * must end up signed out of this tab regardless of what the network did.
 */
export async function signOut(): Promise<void> {
  try {
    await api("/auth/sign-out", { method: "POST" });
  } catch {
    // Already expired, or offline. Either way the tokens go.
  } finally {
    storeTokens(null);
  }
}
