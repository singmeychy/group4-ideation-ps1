/**
 * Google's sign-in button, wrapped so the rest of the app never sees it.
 *
 * The script is fetched from Google at the moment it is needed rather than in
 * `index.html`: the console side of this app has no Google button at all, and
 * a partner who signs in with a password should not be paying for a request
 * to accounts.google.com on every load. It is fetched once and reused.
 *
 * What comes back from Google is an ID token — a signed claim about who they
 * are, meant to be checked by a server. It is sent to the API and checked
 * there. Nothing in here decides anything, and nothing in here is trusted.
 */

const SRC = "https://accounts.google.com/gsi/client";

/** Matches the rest of the portal, which is English and only English. */
const LOCALE = "en";

export const GOOGLE_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";

/** False when no client id is configured, which keeps the button disabled. */
export const googleConfigured = (): boolean => GOOGLE_CLIENT_ID.length > 0;

/** The slice of Google's global this module uses, rather than `any`. */
interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
        auto_select?: boolean;
        button_auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
        itp_support?: boolean;
        use_fedcm_for_prompt?: boolean;
        use_fedcm_for_button?: boolean;
        locale?: string;
      }): void;
      disableAutoSelect?: () => void;
      cancel?: () => void;
      renderButton(
        parent: HTMLElement,
        options: {
          type?: "standard";
          theme?: "outline";
          size?: "large";
          text?: "continue_with";
          shape?: "rectangular";
          width?: number;
          logo_alignment?: "center" | "left";
          locale?: string;
        },
      ): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityApi;
  }
}

/** One load, however many times this is called. */
let loading: Promise<GoogleIdentityApi> | null = null;

function load(): Promise<GoogleIdentityApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (loading) return loading;

  loading = new Promise<GoogleIdentityApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SRC;
    script.async = true;
    script.onload = () => {
      const api = window.google;
      if (api?.accounts?.id) resolve(api);
      else reject(new Error("Google sign-in loaded but is not usable."));
    };
    script.onerror = () => {
      // Let the next attempt try again rather than caching the failure: this
      // is as likely to be a dropped connection as a blocked script.
      loading = null;
      reject(new Error("Google sign-in could not be loaded."));
    };
    document.head.appendChild(script);
  });

  return loading;
}

/**
 * Draws Google's own button into `parent` and calls back with the ID token.
 *
 * Google insists on rendering the button itself — the branding is part of
 * what the user is being asked to trust, and a lookalike of our own would be
 * both against their terms and exactly what a phishing page does.
 */
export async function renderGoogleButton(
  parent: HTMLElement,
  onCredential: (credential: string) => void,
  onError?: (message: string) => void,
): Promise<void> {
  if (!googleConfigured()) {
    throw new Error("Google sign-in is not configured.");
  }

  const api = await load();
  api.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: ({ credential }) => {
      if (credential) {
        onCredential(credential);
      } else {
        onError?.(
          "Google sign-in did not complete. Try again or pick another account.",
        );
      }
    },
    auto_select: false,
    button_auto_select: false,
    cancel_on_tap_outside: true,
    itp_support: true,
    // Use Chrome's native FedCM account chooser for the button so popup
    // blockers and ad-blockers cannot block window.open(). Browsers without
    // FedCM (such as Brave) automatically fall back to the popup flow.
    use_fedcm_for_prompt: true,
    use_fedcm_for_button: true,
    // Google otherwise picks the browser's language, which leaves one Khmer
    // button in the middle of an English form. The app is not translated, so
    // the button should not be either.
    locale: LOCALE,
  });
  parent.innerHTML = "";
  api.accounts.id.renderButton(parent, {
    type: "standard",
    theme: "outline",
    size: "large",
    text: "continue_with",
    shape: "rectangular",
    width: buttonWidth(parent),
    logo_alignment: "center",
    locale: LOCALE,
  });
}

/** Prevents Google from auto-reusing the previous account after sign-out. */
export function resetGoogleSignIn(): void {
  try {
    window.google?.accounts?.id?.disableAutoSelect?.();
    window.google?.accounts?.id?.cancel?.();
  } catch {
    // GSI script was never loaded on this tab.
  }
}

/**
 * How wide to draw the button, in whole pixels.
 *
 * Google wants a number, not a percentage, so the container has to be
 * measured — and it has to be *visible* when it is, or `clientWidth` is 0 and
 * the button comes out at some default narrower than the form it sits above.
 *
 * 400 is Google's own ceiling and 200 their floor; asking for more than 400
 * is ignored rather than honoured, so the card is matched up to that and
 * centred beyond it.
 */
function buttonWidth(parent: HTMLElement): number {
  const measured = Math.round(parent.getBoundingClientRect().width);
  return Math.min(400, Math.max(200, measured || 320));
}
