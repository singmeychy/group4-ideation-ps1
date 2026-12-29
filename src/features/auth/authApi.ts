import { api, forgetToken, keepToken, type TokenGrant } from "@/shared/api/api";
import type { Account } from "@/features/auth/account";
import { resetGoogleSignIn } from "@/features/auth/googleSignIn";
import type { Role } from "@/features/auth/roles";

/**
 * The auth endpoints, as this app uses them.
 *
 * Both portals end the same way: an access token, kept here so no screen has
 * to think about tokens, and a refresh cookie the browser keeps by itself. Both sign in with an address and a password; the
 * only code in the app is the one that confirms a new organizer's address.
 */

interface SignInResponse extends TokenGrant {
  refreshTokenExpiresAt: string;
  account: Account & { id: string };
}

/** What `/auth/me` answers: which portal, and what the profile button shows. */
export interface Me {
  role: Role;
  account: Account & { id: string };
}

/** Keeps the token and hands back the account, so callers never see tokens. */
function keep(result: SignInResponse): Me["account"] {
  keepToken(result);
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

/**
 * Step 1 of console sign-in: checks email + password and emails a 6-digit OTP.
 * No tokens are issued until `verifyStaffOtp` confirms the code.
 */
export const signInStaff = (
  email: string,
  password: string,
): Promise<{ otpRequired: true; email: string }> =>
  api("/auth/staff/sign-in", {
    method: "POST",
    body: { email, password },
    anonymous: true,
  });

/** Step 2 of console sign-in: verifies the emailed 6-digit OTP. */
export async function verifyStaffOtp(
  email: string,
  code: string,
): Promise<Me["account"]> {
  return keep(
    await api<SignInResponse>("/auth/staff/verify-otp", {
      method: "POST",
      body: { email, code },
      anonymous: true,
    }),
  );
}

/** Sends another 6-digit OTP for a console sign-in already in progress. */
export const resendStaffOtp = (email: string): Promise<{ sent: true }> =>
  api("/auth/staff/resend-otp", {
    method: "POST",
    body: { email },
    anonymous: true,
  });

/* ------------------------------------------------------------------- Both */

/** Replaces a temporary password with the user's own private password. */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<Me["account"]> {
  const res = await api<{ account: Me["account"] }>("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
  return res.account;
}

/** The signed-in account, or null when the sign-in is no longer good. */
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
    // Already expired, or offline. Either way the token goes.
  } finally {
    resetGoogleSignIn();
    forgetToken();
  }
}
