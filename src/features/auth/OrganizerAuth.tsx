import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { Button } from "@/shared/ui/ui";
import {
  CODE_LENGTH,
  DEMO_EMAIL,
  DEMO_ORGANIZER_PASSWORD,
  type Account,
} from "@/features/auth/account";
import {
  registerOrganizer,
  resendOrganizerCode,
  signInOrganizer,
  signInWithGoogle,
  verifyOrganizerEmail,
} from "@/features/auth/authApi";
import { googleConfigured, renderGoogleButton } from "@/features/auth/googleSignIn";
import { ApiError, isOffline } from "@/shared/api/api";
import { inputClass } from "@/shared/ui/styles";
import grabLogo from "@/assets/grab-logo.svg";
import BrandPanel from "@/shared/ui/BrandPanel";
import { cn } from "@/shared/ui/cn";
import { DIAL_CODE, formatPhone, isPhone } from "@/shared/format/phone";

const ORGANIZER_POINTS = [
  "Submit your event deck in minutes",
  "Receive tailored ride-promo offers",
  "Negotiate and sign digitally",
];

type Mode = "signin" | "register" | "verify";

type Busy =
  "signing-in" | "registering" | "verifying" | "resending" | "google" | null;

const MODES: { id: Mode; label: string }[] = [
  { id: "signin", label: "Sign in" },
  { id: "register", label: "Create account" },
];

export default function OrganizerAuth({
  onSignIn,
}: {
  onSignIn: (account: Account) => void;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  /** Said after registering, on the sign-in form it hands over to. */
  const [notice, setNotice] = useState<string | null>(null);

  // Sign-in is prefilled with the seeded organizer; registering starts blank.
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_ORGANIZER_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  /** The emailed registration code, digits only. */
  const [code, setCode] = useState("");
  /**
   * The address the code was sent to, kept apart from `email` so that the
   * verify screen names the address that is actually being confirmed even if
   * the field behind it is edited.
   */
  const [pendingEmail, setPendingEmail] = useState("");

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
    setEmail(next === "register" ? "" : DEMO_EMAIL);
    setPassword(next === "register" ? "" : DEMO_ORGANIZER_PASSWORD);
  }

  /**
   * Google has handed back a token. The API decides what it is worth.
   *
   * `useCallback` because the effect below renders the button once and hands
   * Google this function to keep; a new one on every keystroke would mean
   * re-rendering the button on every keystroke.
   */
  const acceptGoogleCredential = useCallback(async (credential: string) => {
    setError(null);
    setNotice(null);
    setBusy("google");
    try {
      onSignIn(await signInWithGoogle(credential));
    } catch (err) {
      fail(err);
      setBusy(null);
    }
    // `fail` and `onSignIn` are stable for this screen's life: `fail` only
    // closes over setState, and the parent passes `onSignIn` once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Draws Google's button, once, when the sign-in or register form is up.
   *
   * Not on the code screen: that step is about an address this app already
   * knows, and offering a different identity there is an invitation to end up
   * signed in as someone other than the account being confirmed.
   */
  useEffect(() => {
    const slot = googleSlot.current;
    if (!slot || !googleConfigured() || mode === "verify") return;
    // Claimed before anything is awaited: the second development run starts
    // long before the first one's button exists, and Google warns about being
    // initialized twice — only the last call stays live.
    if (drawnInto.current === slot) return;
    drawnInto.current = slot;

    renderGoogleButton(
      slot,
      (credential) => {
        void acceptGoogleCredential(credential);
      },
      (message) => {
        setBusy(null);
        setError(message);
      },
    )
      .then(() => setGoogleReady(true))
      .catch(() => {
        // No script, or no network. The password form below still works, so
        // this is a missing option rather than something to shout about, and
        // letting the box go means a later attempt can try again.
        drawnInto.current = null;
        setGoogleReady(false);
      });
  }, [mode, acceptGoogleCredential]);

  /** Whatever went wrong, as one sentence someone can act on. */
  function fail(err: unknown) {
    if (isOffline(err)) {
      setError("Cannot reach the server. Is the API running?");
    } else if (err instanceof ApiError) {
      setError(err.message);
    } else {
      setError("Something went wrong. Try again.");
    }
  }

  /** Where Google draws its own button. Null until that half is wanted. */
  const googleSlot = useRef<HTMLDivElement | null>(null);
  /**
   * The box Google has already been given, rather than a plain "done" flag.
   *
   * React runs effects twice in development, and leaving the code screen
   * unmounts this box and mounts a fresh one. Remembering the element itself
   * answers both: the same box twice is the double-run and is skipped, a
   * different box is a genuine remount and gets its button back.
   */
  const drawnInto = useRef<HTMLDivElement | null>(null);
  const [googleReady, setGoogleReady] = useState(false);

  /** Hands the register flow over to the code screen. */
  function askForCode(address: string, why: string) {
    setPendingEmail(address);
    setCode("");
    setError(null);
    setNotice(why);
    setMode("verify");
  }

  /**
   * Sign in, or create the account the code screen then confirms.
   *
   * The cheap checks run here so the commonest mistakes are answered without
   * a round trip; everything that needs the database — whether the address
   * exists, whether the password matches — is the API's to answer, and its
   * wording is shown as it comes.
   */
  async function submit(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();

    if (
      !address.includes("@") ||
      address.startsWith("@") ||
      address.endsWith("@")
    ) {
      setError(
        mode === "signin"
          ? "Enter the email address you signed up with."
          : "Enter an email address Grab can reach you on.",
      );
      return;
    }
    if (password.length < 8) {
      setError(
        mode === "signin"
          ? "Enter your password."
          : "Choose a password of at least 8 characters.",
      );
      return;
    }

    if (mode === "register") {
      if (name.trim().length < 2) {
        setError("Enter your name so Grab knows who they are replying to.");
        return;
      }
      if (org.trim().length < 2) {
        setError("Enter the organisation you run events for.");
        return;
      }
      if (!isPhone(phone)) {
        setError("Enter a mobile number Grab can reach you on.");
        return;
      }
    }

    setError(null);
    setNotice(null);
    setBusy(mode === "register" ? "registering" : "signing-in");

    try {
      if (mode === "register") {
        // Registering does not sign you in. The account exists after this but
        // cannot be used until the emailed code comes back.
        await registerOrganizer({
          name: name.trim(),
          org: org.trim(),
          email: address,
          phone: formatPhone(phone),
          password,
        });
        setName("");
        setOrg("");
        setPhone("");
        askForCode(address, "Account created. Check your email for the code.");
        setBusy(null);
        return;
      }

      onSignIn(await signInOrganizer(address, password));
    } catch (err) {
      // The password was right and the address was never confirmed: that is
      // not an error to read, it is the step they stopped at. Nothing is
      // resent — the first code may still be good, and the screen offers a
      // new one.
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        askForCode(
          address,
          "This address has not been confirmed yet. Enter the code we emailed, or ask for a new one.",
        );
      } else {
        fail(err);
      }
      setBusy(null);
    }
  }

  /**
   * Spends the code, then hands over to the sign-in form.
   *
   * It stops short of signing in on purpose: the password gets used once
   * while it is fresh in mind, and a code read off someone else's screen is
   * not by itself a way into the portal.
   */
  async function submitCode(e: FormEvent) {
    e.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== CODE_LENGTH) {
      setError(`The code is ${CODE_LENGTH} digits.`);
      return;
    }

    setError(null);
    setNotice(null);
    setBusy("verifying");
    try {
      await verifyOrganizerEmail(pendingEmail, digits);
      setMode("signin");
      setEmail(pendingEmail);
      setPassword("");
      setCode("");
      setNotice("Email confirmed. Sign in to continue.");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  /**
   * Another code.
   *
   * The API answers "sent" even for an address it has no account for, so this
   * can only ever promise that it asked — which is what it says.
   */
  async function resend() {
    setError(null);
    setNotice(null);
    setBusy("resending");
    try {
      await resendOrganizerCode(pendingEmail);
      setCode("");
      setNotice(
        "If that address has an unconfirmed account, a new code is on its way.",
      );
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  const working = busy !== null;

  return (
    <div className="h-full lg:grid lg:grid-cols-[1.08fr_1fr]">
      <BrandPanel
        badge="Event Partner Portal"
        headline="Partner with Grab on your next event."
        points={ORGANIZER_POINTS}
      />

      <div className="grid min-h-full place-items-center overflow-y-auto px-4 py-8 sm:py-12 lg:bg-surface lg:px-10">
        <div className="w-full max-w-[24.5rem]">
          <div className="rounded-card border border-line bg-surface p-6 shadow-soft sm:p-7 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            {/* Compact brand lockup on mobile where the left panel is hidden */}
            <div className="mb-5 flex items-center gap-2.5 lg:hidden">
              <img
                src={grabLogo}
                alt="Grab"
                className="h-[19px] w-auto shrink-0"
              />
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-brand-dark">
                Event Partner Portal
              </span>
            </div>

            {mode === "verify" ? (
              <>
                <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
                  Confirm your email
                </h1>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
                  Enter the {CODE_LENGTH}-digit code sent to{" "}
                  <span className="break-all font-medium text-ink-2">
                    {pendingEmail}
                  </span>
                  .
                </p>

                <form onSubmit={submitCode} className="mt-5 space-y-3">
                  <input
                    value={code}
                    inputMode="numeric"
                    maxLength={CODE_LENGTH}
                    autoFocus
                    autoComplete="one-time-code"
                    aria-label={`${CODE_LENGTH}-digit code`}
                    placeholder={"0".repeat(CODE_LENGTH)}
                    onChange={(e) => {
                      setCode(e.target.value.replace(/\D/g, ""));
                      setError(null);
                    }}
                    className={cn(
                      inputClass,
                      "tnum py-3 text-center text-[22px] tracking-[0.4em]",
                    )}
                  />

                  <NoticeNote notice={notice} />
                  <ErrorNote error={error} />

                  <Button type="submit" block size="lg" disabled={working}>
                    {busy === "verifying" ? "Confirming…" : "Confirm email"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    block
                    size="sm"
                    disabled={working}
                    onClick={resend}
                  >
                    {busy === "resending" ? "Sending…" : "Send another code"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    block
                    size="sm"
                    icon="arrow-left"
                    disabled={working}
                    onClick={() => switchTo("signin")}
                  >
                    Back to sign in
                  </Button>
                </form>
              </>
            ) : (
              <>
                <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
                  {mode === "signin"
                    ? "Welcome back"
                    : "Create partner account"}
                </h1>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
                  {mode === "signin"
                    ? "Sign in to submit proposals, review offers, and sign agreements."
                    : "Set up your organizer profile to propose an event partnership."}
                </p>

                {/* One tab bar: most people arrive having picked the wrong half. */}
                <div
                  role="tablist"
                  aria-label="Sign in or create an account"
                  className="mt-5 flex gap-1 rounded-xl bg-canvas p-1"
                >
                  {MODES.map((m) => {
                    const on = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        role="tab"
                        type="button"
                        aria-selected={on}
                        disabled={working}
                        onClick={() => switchTo(m.id)}
                        className={cn(
                          "min-h-10 flex-1 rounded-lg text-[13px] font-medium transition-all",
                          on
                            ? "bg-surface text-ink shadow-soft"
                            : "text-ink-3 hover:text-ink",
                        )}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Google renders its own button in here. Drawn by the
                    effect above, so this is only ever an empty box with a
                    width for Google to measure. */}
                <div
                  ref={googleSlot}
                  className={cn(
                    // Never `hidden`: Google measures this box to size its
                    // button, and a display:none box measures zero. Empty, it
                    // takes no height anyway, so the margin is what waits
                    // until there is something to separate. Never clipped:
                    // Google's frame is larger than its button and overhangs
                    // this box, so clipping cuts off the button's border.
                    "flex w-full justify-center",
                    googleReady && "mt-4",
                    busy === "google" && "pointer-events-none opacity-60",
                  )}
                />

                {/* Shown only when Google cannot be: no client id, offline,
                    or a blocked script. Disabled and honest beats a button
                    that looks ready and does nothing. */}
                {!googleReady && (
                  <button
                    type="button"
                    disabled
                    title={
                      googleConfigured()
                        ? "Google sign-in could not be loaded"
                        : "Google sign-in is not configured on this build"
                    }
                    className="mt-4 inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink-4 shadow-soft"
                  >
                    <GoogleMark />
                    Continue with Google
                    <span className="text-[11px] font-normal">
                      (unavailable)
                    </span>
                  </button>
                )}

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-ink-4">
                    or
                  </span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <form onSubmit={submit} className="space-y-3.5">
                  {mode === "register" && (
                    <>
                      <Field label="Your name" icon="users">
                        <input
                          value={name}
                          autoComplete="name"
                          placeholder="Dara Chea"
                          onChange={(e) => {
                            setName(e.target.value);
                            setError(null);
                          }}
                          className={cn(inputClass, "min-h-11 pl-9")}
                        />
                      </Field>

                      <Field label="Organisation" icon="store">
                        <input
                          value={org}
                          autoComplete="organization"
                          placeholder="Brightstage Events"
                          onChange={(e) => {
                            setOrg(e.target.value);
                            setError(null);
                          }}
                          className={cn(inputClass, "min-h-11 pl-9")}
                        />
                      </Field>
                    </>
                  )}

                  {mode === "register" && (
                    <Field
                      label="Mobile number"
                      hint="So Grab can reach you"
                      icon="phone"
                    >
                      <input
                        type="tel"
                        value={phone}
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder={`${DIAL_CODE} 12 345 678`}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          setError(null);
                        }}
                        className={cn(inputClass, "tnum min-h-11 pl-9")}
                      />
                    </Field>
                  )}

                  {/* The address is the identity: it is what the portal
                      signs you in as, and where Grab replies. */}
                  <Field label="Email address" icon="mail">
                    <input
                      type="email"
                      value={email}
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@yourevents.com"
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                      className={cn(inputClass, "min-h-11 pl-9")}
                    />
                  </Field>

                  <Field
                    label="Password"
                    hint={
                      mode === "register" ? "At least 8 characters" : undefined
                    }
                    icon="lock"
                  >
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      autoComplete={
                        mode === "register"
                          ? "new-password"
                          : "current-password"
                      }
                      placeholder="••••••••"
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError(null);
                      }}
                      className={cn(inputClass, "min-h-11 pl-9 pr-10")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 transition-colors hover:bg-canvas hover:text-ink-2"
                    >
                      <Icon name={showPassword ? "eye-off" : "eye"} size={15} />
                    </button>
                  </Field>

                  <NoticeNote notice={notice} />
                  <ErrorNote error={error} />

                  <Button
                    type="submit"
                    block
                    size="lg"
                    disabled={working}
                    className="mt-1"
                  >
                    {busy === "google"
                      ? "Signing in with Google…"
                      : busy === "signing-in"
                        ? "Signing in…"
                        : busy === "registering"
                          ? "Creating account…"
                          : mode === "signin"
                            ? "Sign in"
                            : "Create account"}
                  </Button>
                </form>
              </>
            )}

            <p className="mt-6 flex items-center gap-2 border-t border-line pt-4 text-[11.5px] leading-snug text-ink-4">
              <Icon name="shield" size={13} className="shrink-0 text-ink-4" />
              Operated by EventDesk · Private to your organization
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Google's mark, in its own colours — the one logo the portal does not tint. */
function GoogleMark() {
  return (
    <svg
      viewBox="0 0 48 48"
      width={17}
      height={17}
      aria-hidden
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M45.1 24.5c0-1.6-.1-2.8-.4-4H24v7.3h12.1c-.2 2-1.6 5-4.5 7l-.1.3 6.5 5 .5.1c4.1-3.8 6.6-9.4 6.6-15.7"
      />
      <path
        fill="#34A853"
        d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.9-5.4c-1.8 1.3-4.3 2.2-7.6 2.2-5.8 0-10.7-3.8-12.5-9.1l-.3.1-6.7 5.2-.1.3C7.9 40.9 15.4 46 24 46"
      />
      <path
        fill="#FBBC05"
        d="M11.5 28.4c-.5-1.4-.7-2.9-.7-4.4s.3-3 .7-4.4v-.3l-6.8-5.3-.2.1C2.9 17 2 20.4 2 24s.9 7 2.5 10z"
      />
      <path
        fill="#EA4335"
        d="M24 10.5c4.1 0 6.9 1.8 8.5 3.3l6.2-6C34.9 4.3 29.9 2 24 2 15.4 2 7.9 7.1 4.5 14l7 5.6c1.8-5.3 6.7-9.1 12.5-9.1"
      />
    </svg>
  );
}

/** A labelled box with the icon sitting inside it, on the left. */
function Field({
  label,
  hint,
  icon,
  children,
}: {
  label: string;
  hint?: string;
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-medium text-ink-2">{label}</span>
        {hint && <span className="text-[11px] text-ink-4">{hint}</span>}
      </span>
      <span className="relative block">
        <Icon
          name={icon}
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4"
        />
        {children}
      </span>
    </label>
  );
}

/** The good-news twin of ErrorNote: said once, after registering. */
function NoticeNote({ notice }: { notice: string | null }) {
  if (!notice) return null;
  return (
    <p
      role="status"
      className="flex items-start gap-1.5 rounded-lg bg-brand-soft px-2.5 py-2 text-[12px] leading-snug text-brand-dark"
    >
      <Icon name="check" size={13} className="mt-px shrink-0" />
      {notice}
    </p>
  );
}

function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-1.5 rounded-lg bg-danger-soft px-2.5 py-2 text-[12px] leading-snug text-danger"
    >
      <Icon name="info" size={13} className="mt-px shrink-0" />
      {error}
    </p>
  );
}
