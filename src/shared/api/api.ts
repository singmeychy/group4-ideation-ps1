/**
 * The one place this app talks to the API.
 *
 * Everything goes through `api()`: it attaches the access token, parses the
 * error shape Nest returns, and — the part worth reading — recovers from an
 * expired token without the caller knowing.
 *
 * Base URL comes from VITE_API_URL so a build can point at a deployed API.
 */

const BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) ??
  "http://localhost:3000/api"
).replace(/\/+$/, "");

/** An error the API reported, with the status so callers can branch on it. */
export class ApiError extends Error {
  // Assigned in the body rather than as a parameter property: this project
  // builds with `erasableSyntaxOnly`, which rules those out.
  status: number;

  /**
   * The machine-readable `error` field, when the API sent one it chose rather
   * than Nest's default ("Forbidden"). A screen that has to *do* something
   * different — send someone to the verification step, say — branches on this
   * instead of matching the sentence, which is written for people and will be
   * reworded.
   */
  code?: string;

  /** What a refused PDF left out, when the API lists it. */
  missing: string[];

  constructor(status: number, message: string, code?: string, missing: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.missing = missing;
  }
}

/* ------------------------------------------------------------------ Tokens
 * The access token lives in this variable and nowhere else, so a reload loses
 * it. The refresh token is an httpOnly cookie this code cannot see: the
 * browser stores it and sends it to /auth by itself.
 */

/** What a sign-in or a refresh answers, as far as this module cares. */
export interface TokenGrant {
  accessToken: string;
  account: { id: string };
}

let accessToken: string | null = null;

/** Whose token it is, to notice another tab signing in as someone else. */
let accountId: string | null = null;

/**
 * Not a credential, only a note that the cookie is probably there. It saves a
 * pointless refresh at the door, and it means someone who signed out while
 * offline, when the cookie could not be cleared, is not signed back in.
 */
const SIGNED_IN_KEY = "eventdesk-signed-in";

export function mayHaveSession(): boolean {
  try {
    return window.localStorage.getItem(SIGNED_IN_KEY) !== null;
  } catch {
    return false;
  }
}

export function keepToken(grant: TokenGrant): void {
  accessToken = grant.accessToken;
  accountId = grant.account.id;
  try {
    window.localStorage.setItem(SIGNED_IN_KEY, "1");
  } catch {
    // Storage switched off: the app still works, it just forgets on reload.
  }
}

export function forgetToken(): void {
  accessToken = null;
  accountId = null;
  try {
    window.localStorage.removeItem(SIGNED_IN_KEY);
  } catch {
    // Nothing was stored either.
  }
}

/* ----------------------------------------------------------------- Refresh */

let sessionLost: () => void = () => {};

/** Called when this tab's sign-in is over, so the app can show the door. */
export function onSessionLost(listener: () => void): void {
  sessionLost = listener;
}

/**
 * The in-flight refresh, if there is one.
 *
 * Refresh tokens rotate on the server: using one spends it, and presenting a
 * spent one reads as theft and ends every session on the account. So the
 * first 401 starts the refresh and the rest wait on this promise. Tabs share
 * the cookie, so a lock makes them take turns as well.
 */
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });

  if (res.status === 401) {
    forgetToken();
    sessionLost();
    return false;
  }
  // The server is struggling, which says nothing about the session.
  if (!res.ok) {
    const { message, code, missing } = await failureFrom(res);
    throw new ApiError(res.status, message, code, missing);
  }

  const grant = (await res.json()) as TokenGrant;
  if (accountId !== null && grant.account.id !== accountId) {
    // Another tab signed in as someone else. This one must not carry on
    // showing the first person while acting as the second.
    accessToken = null;
    accountId = null;
    sessionLost();
    return false;
  }
  keepToken(grant);
  return true;
}

/** Gets a new access token from the cookie. False when there is no session. */
export function refreshOnce(): Promise<boolean> {
  // `locks` is missing on plain http, outside localhost.
  const locks = navigator.locks as LockManager | undefined;
  refreshing ??= (
    locks ? locks.request("eventdesk-refresh", refreshTokens) : refreshTokens()
  ).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/* ------------------------------------------------------------------ Request */

interface Options {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Skips the token and the refresh dance — for signing in. */
  anonymous?: boolean;
}

async function send(path: string, options: Options): Promise<Response> {
  const token = options.anonymous ? null : accessToken;
  // The browser writes a form's own content type, boundary included.
  const isForm = options.body instanceof FormData;
  return fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    // Signing in and out set and clear the refresh cookie.
    credentials: "include",
    headers: {
      ...(options.body === undefined || isForm
        ? {}
        : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: isForm
      ? (options.body as FormData)
      : options.body === undefined
        ? undefined
        : JSON.stringify(options.body),
  });
}

/**
 * Calls the API and gives back the parsed body.
 *
 * A 401 on an authenticated call means the access token has expired — it
 * lives fifteen minutes — so one refresh is attempted and the call is retried
 * exactly once. Retrying more than once would loop against an account that
 * has genuinely been signed out.
 */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options);

  if (res.status === 401 && !options.anonymous) {
    const recovered = await refreshOnce();
    if (recovered) res = await send(path, options);
  }

  if (!res.ok) {
    const { message, code, missing } = await failureFrom(res);
    throw new ApiError(res.status, message, code, missing);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Authenticated binary download (e.g. a PDF deck), with the same 401 refresh retry. */
export async function apiBlob(path: string): Promise<Blob> {
  let res = await send(path, { method: "GET" });
  if (res.status === 401) {
    const recovered = await refreshOnce();
    if (recovered) res = await send(path, { method: "GET" });
  }
  if (!res.ok) {
    const { message, code, missing } = await failureFrom(res);
    throw new ApiError(res.status, message, code, missing);
  }
  return res.blob();
}

/**
 * Nest sends `{ message, error }`, and `message` is an array when a DTO fails
 * validation. Anything else — a proxy error page, a dead server — must still
 * come out as a sentence a person can read.
 *
 * `error` is only passed on when it looks like a code this app chose
 * (SHOUTING_CASE); Nest fills it with the status name otherwise, and
 * "Forbidden" is not something worth branching on.
 */
async function failureFrom(
  res: Response,
): Promise<{ message: string; code?: string; missing?: string[] }> {
  let code: string | undefined;
  let missing: string[] | undefined;
  try {
    const body = (await res.json()) as { message?: unknown; error?: unknown; missing?: string[] };
    const { message, error } = body;
    if (Array.isArray(body.missing)) missing = body.missing;
    if (typeof error === "string" && /^[A-Z][A-Z0-9_]+$/.test(error)) {
      code = error;
    }
    // A 429 with a code of our own (AI_BUSY, AI_LIMIT) says what to do and
    // when; the throttler's own 429 does not, so that one is replaced below.
    if (res.status === 429 && !code) return { message: TOO_MANY };
    if (Array.isArray(message)) return { message: message.join(" "), code, missing };
    if (typeof message === "string" && message) return { message, code, missing };
  } catch {
    // Not JSON.
  }
  if (res.status === 429) return { message: TOO_MANY, code };
  return {
    message:
      res.status >= 500
        ? "The server had a problem. Try again in a moment."
        : `Something went wrong (${res.status}).`,
    code,
  };
}

/**
 * What a rate limit should say.
 *
 * The API's own words for this are "ThrottlerException: Too Many Requests",
 * which tells someone who mistyped their password four times nothing they can
 * use. Replaced here rather than on the server, because the server is right
 * to be terse and this is the layer that talks to people.
 */
const TOO_MANY = "Too many attempts. Wait a few minutes and try again.";

/** True when the API cannot be reached at all, as opposed to refusing. */
export const isOffline = (err: unknown): boolean =>
  err instanceof TypeError ||
  (err instanceof Error && err.name === "TypeError");

/** A path on the API, which needs the sign-in to open. */
export const isServerFile = (url?: string) => !!url?.startsWith("/proposals/");
