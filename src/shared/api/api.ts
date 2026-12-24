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

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/* ------------------------------------------------------------------ Tokens
 * sessionStorage, per tab, so the console and the organizer portal can be
 * open side by side as two different people — the same choice the session
 * module already made, and the quickest way to see the access rules working.
 */

const ACCESS_KEY = "eventdesk-access-token";
const REFRESH_KEY = "eventdesk-refresh-token";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const read = (key: string): string | null => {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

export const accessToken = (): string | null => read(ACCESS_KEY);

export function storeTokens(tokens: TokenPair | null): void {
  try {
    if (!tokens) {
      window.sessionStorage.removeItem(ACCESS_KEY);
      window.sessionStorage.removeItem(REFRESH_KEY);
      return;
    }
    window.sessionStorage.setItem(ACCESS_KEY, tokens.accessToken);
    window.sessionStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  } catch {
    // Storage switched off: the app still works, it just forgets on reload.
  }
}

/* ----------------------------------------------------------------- Refresh */

/**
 * The in-flight refresh, if there is one.
 *
 * Refresh tokens rotate on the server: using one spends it. Two requests that
 * both 401 must therefore not both refresh — the second would present a spent
 * token, which the server reads as a stolen one and answers by ending every
 * session on the account. So the first 401 starts the refresh and the rest
 * wait on this promise.
 */
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refreshToken = read(REFRESH_KEY);
  if (!refreshToken) return false;

  const res = await fetch(`${BASE}/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    storeTokens(null);
    return false;
  }

  const body = (await res.json()) as TokenPair;
  storeTokens({
    accessToken: body.accessToken,
    refreshToken: body.refreshToken,
  });
  return true;
}

function refreshOnce(): Promise<boolean> {
  refreshing ??= refreshTokens().finally(() => {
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
  const token = options.anonymous ? null : accessToken();
  return fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.body === undefined
        ? {}
        : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
    const { message, code } = await failureFrom(res);
    throw new ApiError(res.status, message, code);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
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
): Promise<{ message: string; code?: string }> {
  if (res.status === 429) return { message: TOO_MANY };

  let code: string | undefined;
  try {
    const body = (await res.json()) as { message?: unknown; error?: unknown };
    const { message, error } = body;
    if (typeof error === "string" && /^[A-Z][A-Z0-9_]+$/.test(error)) {
      code = error;
    }
    if (Array.isArray(message)) return { message: message.join(" "), code };
    if (typeof message === "string" && message) return { message, code };
  } catch {
    // Not JSON.
  }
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
