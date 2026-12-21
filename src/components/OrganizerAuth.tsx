import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Icon, { type IconName } from "./Icon";
import { Button } from "./ui";
import {
  DEMO_PHONE,
  GOOGLE_ORGANIZER,
  ORGANIZER,
  ORGANIZER_DEMO_CODE,
  RESEND_SECONDS,
  type Account,
} from "../lib/account";
import { inputClass } from "../lib/styles";
import grabLogo from "../assets/grab-logo.svg";
import BrandPanel from "./BrandPanel";
import { cn } from "../lib/cn";
import { DIAL_CODE, formatPhone, isPhone } from "../lib/phone";

/**
 * The organizer's door: sign in, or create an account.
 *
 * Organizers come from outside Grab, so unlike the admin console this portal
 * has to let someone in who has never been here. Both halves live on one
 * screen with one tab bar, because the commonest reason to be here is having
 * picked the wrong one.
 *
 * There is no password anywhere. The door asks for a mobile number and texts
 * a code to it: the organizer already knows Grab by their number, it is the
 * detail Grab replies on, and a code they are sent is one less thing to have
 * forgotten. Google sits beside it for the organizers who would rather not
 * type anything at all. Both halves end the same way — a number, a code, and
 * you are in — so registering is the sign-in with three more fields.
 *
 * On a wide screen the door is two halves: the brand panel on the left, the
 * form on the right, so the eye lands on the fields rather than in the middle
 * of an empty page. Below `lg` the panel drops away and the card is the
 * screen — a phone has no room for scene-setting.
 */
/** What an organizer gets out of the portal, in the order they meet it. */
const ORGANIZER_POINTS = [
  "Submit your event deck in minutes",
  "Receive tailored ride-promo offers",
  "Negotiate and sign digitally",
];

type Mode = "signin" | "register";

/** Give the number, then prove it is yours. */
type Step = "details" | "code";

type Busy = "sending" | "verifying" | "google" | null;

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
  const [step, setStep] = useState<Step>("details");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);

  // Sign-in is prefilled with the demo organizer; registering starts blank.
  const [phone, setPhone] = useState(DEMO_PHONE);
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");

  // The code, and who it lets in once it matches.
  const [code, setCode] = useState(ORGANIZER_DEMO_CODE);
  const [pending, setPending] = useState<Account | null>(null);
  const [wait, setWait] = useState(0);

  // A code you can ask for again straight away is not worth sending.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function switchTo(next: Mode) {
    setMode(next);
    setStep("details");
    setError(null);
    setPhone(next === "register" ? "" : DEMO_PHONE);
  }

  /** Lets the account land in the portal after a believable pause. */
  function enter(account: Account) {
    setBusy("verifying");
    setTimeout(() => onSignIn(account), 600);
  }

  /** Texts the code — or rather pretends to — and moves to the second step. */
  function sendCode(account: Account) {
    setPending(account);
    setBusy("sending");
    setError(null);
    setTimeout(() => {
      setBusy(null);
      setStep("code");
      setCode(ORGANIZER_DEMO_CODE);
      setWait(RESEND_SECONDS);
    }, 600);
  }

  function submitDetails(e: FormEvent) {
    e.preventDefault();

    if (mode === "register") {
      if (name.trim().length < 2) {
        setError("Enter your name so Grab knows who they are replying to.");
        return;
      }
      if (org.trim().length < 2) {
        setError("Enter the organisation you run events for.");
        return;
      }
    }

    if (!isPhone(phone)) {
      setError(
        mode === "signin"
          ? "Enter the mobile number you signed up with."
          : "Enter a mobile number Grab can text a code to."
      );
      return;
    }

    // One demo organizer, so any number signs in as them; a new account keeps
    // what was typed, which is what the portal then shows back.
    sendCode(
      mode === "signin"
        ? { ...ORGANIZER, phone: formatPhone(phone) }
        : {
            name: name.trim(),
            org: org.trim(),
            // The door asks for a number, not an address. Grab needs one to
            // reply to, so the proposal asks for it where it is first used.
            email: "—",
            phone: formatPhone(phone),
            role: "Event organizer",
          }
    );
  }

  function submitCode(e: FormEvent) {
    e.preventDefault();
    if (!pending) return;
    if (code.replace(/\D/g, "") !== ORGANIZER_DEMO_CODE) {
      setError("That code did not match. Check your messages and try again.");
      return;
    }
    setError(null);
    enter(pending);
  }

  function resend() {
    if (wait > 0) return;
    setCode(ORGANIZER_DEMO_CODE);
    setError(null);
    setWait(RESEND_SECONDS);
  }

  function continueWithGoogle() {
    setError(null);
    setBusy("google");
    // Google has already said who this is, so there is no code to send.
    setTimeout(() => onSignIn(GOOGLE_ORGANIZER), 700);
  }

  const working = busy !== null;

  return (
    <div className="h-full lg:grid lg:grid-cols-[1.08fr_1fr]">
      <BrandPanel
        badge="Event Partner Portal"
        headline="Partner with Grab on your next event."
        points={ORGANIZER_POINTS}
        variant="organizer"
      />

      <div className="grid min-h-full place-items-center overflow-y-auto px-4 py-8 sm:py-12 lg:bg-surface lg:px-10">
        <div className="w-full max-w-[24.5rem]">
          <div className="rounded-card border border-line bg-surface p-6 shadow-soft sm:p-7 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            {/* Compact brand lockup on mobile where the left panel is hidden */}
            <div className="mb-5 flex items-center gap-2.5 lg:hidden">
              <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-brand-dark">
                Event Partner Portal
              </span>
            </div>

            {step === "code" ? (
              <CodeStep
                mode={mode}
                phone={pending?.phone ?? formatPhone(phone)}
                code={code}
                wait={wait}
                busy={busy}
                error={error}
                onCode={(value) => {
                  setCode(value);
                  setError(null);
                }}
                onSubmit={submitCode}
                onResend={resend}
                onBack={() => {
                  setStep("details");
                  setError(null);
                }}
              />
            ) : (
              <>
                <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
                  {mode === "signin" ? "Welcome back" : "Create partner account"}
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
                            : "text-ink-3 hover:text-ink"
                        )}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Google sits above the form: for the people it suits, the
                    fields below are something they never have to read. */}
                <button
                  type="button"
                  onClick={continueWithGoogle}
                  disabled={working}
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink shadow-soft transition-colors hover:border-ink-4 hover:bg-canvas/50 disabled:text-ink-4 disabled:hover:border-line"
                >
                  <GoogleMark />
                  {busy === "google" ? "Opening Google…" : "Continue with Google"}
                </button>

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-ink-4">or</span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <form onSubmit={submitDetails} className="space-y-3.5">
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

                  <Field
                    label="Mobile number"
                    hint={`Texts a ${ORGANIZER_DEMO_CODE.length}-digit code`}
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

                  <ErrorNote error={error} />

                  <Button type="submit" block size="lg" disabled={working} className="mt-1">
                    {busy === "sending"
                      ? "Sending code…"
                      : mode === "signin"
                        ? "Continue with SMS"
                        : "Create account"}
                  </Button>
                </form>
              </>
            )}

            <p className="mt-6 flex items-center gap-2 border-t border-line pt-4 text-[11.5px] leading-snug text-ink-4">
              <Icon name="shield" size={13} className="shrink-0 text-ink-4" />
              {step === "code"
                ? "Your number signs you in and is never shared publicly."
                : "Operated by EventDesk · Private to your organization"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The second step, and the only one that decides anything. It is the same
 * screen whether you are signing in or registering: the number is on it, and
 * so is the way back, because a wrong digit in a phone number is the one
 * mistake this step cannot tell you about.
 */
function CodeStep({
  mode,
  phone,
  code,
  wait,
  busy,
  error,
  onCode,
  onSubmit,
  onResend,
  onBack,
}: {
  mode: Mode;
  phone: string;
  code: string;
  wait: number;
  busy: Busy;
  error: string | null;
  onCode: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  onResend: () => void;
  onBack: () => void;
}) {
  return (
    <>
      <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
        Enter the code
      </h1>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
        We sent a {ORGANIZER_DEMO_CODE.length}-digit code to{" "}
        <span className="tnum font-medium text-ink-2">{phone}</span>.
      </p>

      <form onSubmit={onSubmit} className="mt-5 space-y-3">
        <input
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={ORGANIZER_DEMO_CODE.length}
          autoFocus
          aria-label={`${ORGANIZER_DEMO_CODE.length}-digit code`}
          placeholder={"0".repeat(ORGANIZER_DEMO_CODE.length)}
          onChange={(e) => onCode(e.target.value.replace(/\D/g, ""))}
          className={cn(inputClass, "tnum py-3 text-center text-[22px] tracking-[0.4em]")}
        />

        <ErrorNote error={error} />

        <Button type="submit" block size="lg" disabled={busy !== null}>
          {busy === "verifying"
            ? mode === "register"
              ? "Creating account…"
              : "Signing in…"
            : "Verify and continue"}
        </Button>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon="arrow-left"
            disabled={busy !== null}
            onClick={onBack}
          >
            Change number
          </Button>

          {wait > 0 ? (
            <span className="tnum px-3 text-[12px] text-ink-4">Resend in {wait}s</span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy !== null}
              onClick={onResend}
            >
              Resend code
            </Button>
          )}
        </div>
      </form>
    </>
  );
}

/** Google's mark, in its own colours — the one logo the portal does not tint. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width={17} height={17} aria-hidden className="shrink-0">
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
