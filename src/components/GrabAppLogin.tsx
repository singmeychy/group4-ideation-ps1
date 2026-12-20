import { useState, type FormEvent } from "react";
import Icon from "./Icon";
import { Button } from "./ui";
import { GRAB_DEMO_OTP, ORGANIZER } from "../lib/account";
import { inputClass } from "../lib/styles";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

/**
 * Signing in to Grab itself — not to Partnership.
 *
 * Partnership is a mini app: it has no account of its own and no login of its
 * own. You sign in to the Grab app, land on the Grab home, and the mini app
 * opens inside it with the account already in hand. So this is the Grab
 * consumer sign-in — a phone number and the code Grab sends back.
 */
type Step = "phone" | "code";

/** The country the demo account is in; Grab asks for the number without it. */
const DIAL_CODE = "+855";
const LOCAL_NUMBER = ORGANIZER.phone.replace(DIAL_CODE, "").trim();

export default function GrabAppLogin({
  onSignIn,
  onGoToConsole,
}: {
  onSignIn: () => void;
  onGoToConsole: () => void;
}) {
  const [step, setStep] = useState<Step>("phone");
  // Prefilled with the demo account, so signing in is two taps.
  const [number, setNumber] = useState(LOCAL_NUMBER);
  const [code, setCode] = useState(GRAB_DEMO_OTP);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function sendCode(e: FormEvent) {
    e.preventDefault();
    if (number.replace(/\D/g, "").length < 8) {
      setError("Enter your mobile number to continue.");
      return;
    }
    setError(null);
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      setStep("code");
    }, 500);
  }

  function verify(e: FormEvent) {
    e.preventDefault();
    if (code.replace(/\s/g, "") !== GRAB_DEMO_OTP) {
      setError("That code did not match. Check your messages and try again.");
      return;
    }
    setError(null);
    setBusy(true);
    // A short pause so the handover reads as a real check, not a toggle.
    setTimeout(onSignIn, 600);
  }

  return (
    <div className="flex min-h-full flex-col bg-surface px-6 pb-7 pt-11">
      <img src={grabLogo} alt="Grab" className="h-7 w-auto self-start" />

      {step === "phone" ? (
        <>
          <h1 className="mt-7 text-[22px] font-semibold leading-tight text-ink">
            Sign in to Grab
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
            Your Grab account opens everything in the app — rides, food, and the Partnership
            mini app.
          </p>

          <form onSubmit={sendCode} className="mt-6 space-y-3">
            <label className="block">
              <span className="mb-1 block text-[12px] font-medium text-ink-2">Mobile number</span>
              <span className="flex items-stretch gap-2">
                <span className="tnum inline-flex min-h-11 shrink-0 items-center rounded-[10px] border border-line bg-canvas px-3 text-sm text-ink-2">
                  {DIAL_CODE}
                </span>
                <input
                  type="tel"
                  value={number}
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="12 345 678"
                  onChange={(e) => {
                    setNumber(e.target.value);
                    setError(null);
                  }}
                  className={cn(inputClass, "tnum min-h-11")}
                />
              </span>
            </label>

            <ErrorNote error={error} />

            <Button type="submit" block size="lg" disabled={busy}>
              {busy ? "Sending code…" : "Continue"}
            </Button>
          </form>
        </>
      ) : (
        <>
          <h1 className="mt-7 text-[22px] font-semibold leading-tight text-ink">
            Enter your code
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
            We sent a {GRAB_DEMO_OTP.length}-digit code to{" "}
            <span className="tnum font-medium text-ink-2">
              {DIAL_CODE} {number.trim()}
            </span>
            .
          </p>

          <form onSubmit={verify} className="mt-6 space-y-3">
            <input
              value={code}
              inputMode="numeric"
              maxLength={GRAB_DEMO_OTP.length}
              autoFocus
              aria-label={`${GRAB_DEMO_OTP.length}-digit code`}
              placeholder={"0".repeat(GRAB_DEMO_OTP.length)}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, ""));
                setError(null);
              }}
              className={cn(inputClass, "tnum py-3 text-center text-[22px] tracking-[0.4em]")}
            />

            <ErrorNote error={error} />

            <Button type="submit" block size="lg" disabled={busy}>
              {busy ? "Signing in…" : "Verify and continue"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              block
              size="sm"
              icon="arrow-left"
              disabled={busy}
              onClick={() => {
                setStep("phone");
                setCode(GRAB_DEMO_OTP);
                setError(null);
              }}
            >
              Change number
            </Button>
          </form>
        </>
      )}

      <div className="mt-auto pt-8">
        <p className="text-center text-[11px] leading-relaxed text-ink-4">
          Prototype — no real credentials are checked.
        </p>
        <button
          type="button"
          onClick={onGoToConsole}
          className="mx-auto mt-1 flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium text-ink-3 transition-colors hover:bg-muted-soft hover:text-ink"
        >
          <Icon name="lock" size={13} />
          Grab staff? Open the review console
        </button>
      </div>
    </div>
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
