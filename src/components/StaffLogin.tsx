import { useState, type FormEvent } from "react";
import Icon from "./Icon";
import { Button } from "./ui";
import {
  STAFF,
  STAFF_DEMO_CODE,
  STAFF_DEMO_PASSWORD,
  STAFF_DOMAIN,
} from "../lib/account";
import { inputClass } from "../lib/styles";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

/**
 * The console is an internal tool, so unlike the organizer mini app it asks
 * who you are: a Grab work address and password, then a one-time code.
 */
type Step = "signin" | "code";

export default function StaffLogin({
  onSignIn,
  onLeaveConsole,
}: {
  onSignIn: () => void;
  /** Wrong door: this is the staff console, not the organizer portal. */
  onLeaveConsole: () => void;
}) {
  const [step, setStep] = useState<Step>("signin");
  // Every field starts filled with the demo account: signing in is two clicks.
  const [email, setEmail] = useState(STAFF.email);
  const [password, setPassword] = useState(STAFF_DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState(STAFF_DEMO_CODE);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"password" | "code" | null>(null);

  function submitSignIn(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address.endsWith(`@${STAFF_DOMAIN}`)) {
      setError(`The console is for Grab staff — use your @${STAFF_DOMAIN} address.`);
      return;
    }
    if (password.length < 4) {
      setError("Enter your password to continue.");
      return;
    }
    setError(null);
    setBusy("password");
    setTimeout(() => {
      setBusy(null);
      setStep("code");
    }, 500);
  }

  function submitCode(e: FormEvent) {
    e.preventDefault();
    if (code.replace(/\s/g, "") !== STAFF_DEMO_CODE) {
      setError("That code did not match. Check Grab Authenticator and try again.");
      return;
    }
    setError(null);
    setBusy("code");
    // A short pause makes the demo read as a real check rather than a toggle.
    setTimeout(onSignIn, 600);
  }

  return (
    <div className="grid min-h-full place-items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[25rem]">
        <div className="rounded-card border border-line bg-surface p-6 shadow-soft sm:p-7">
          <div className="flex items-center gap-2.5">
            <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-brand-dark">
              Internal
            </span>
          </div>

          {step === "signin" ? (
            <>
              <h1 className="mt-4 text-[19px] font-semibold leading-tight text-ink">
                Partnership console
              </h1>
              <p className="mt-1 text-[13px] leading-snug text-ink-3">
                Sign in to review event proposals, offers and agreements.
              </p>

              <form onSubmit={submitSignIn} className="mt-5 space-y-3">
                <Field label="Email" icon="mail">
                  <input
                    type="email"
                    value={email}
                    autoComplete="username"
                    placeholder={`you@${STAFF_DOMAIN}`}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(null);
                    }}
                    className={cn(inputClass, "pl-9")}
                  />
                </Field>

                <Field label="Password" icon="lock">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    className={cn(inputClass, "pl-9 pr-10")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 transition-colors hover:bg-canvas hover:text-ink-2"
                  >
                    <Icon name={showPassword ? "eye-off" : "eye"} size={15} />
                  </button>
                </Field>

                

                <ErrorNote error={error} />

                <Button type="submit" block size="lg" disabled={busy !== null}>
                  {busy === "password" ? "Checking…" : "Sign in"}
                </Button>
              </form>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-[19px] font-semibold leading-tight text-ink">
                Two-step verification
              </h1>
              <p className="mt-1 text-[13px] leading-snug text-ink-3">
                Enter the {STAFF_DEMO_CODE.length}-digit code from Grab Authenticator for{" "}
                <span className="break-all font-medium text-ink-2">{email.trim()}</span>.
              </p>

              <form onSubmit={submitCode} className="mt-5 space-y-3">
                <input
                  value={code}
                  inputMode="numeric"
                  maxLength={STAFF_DEMO_CODE.length}
                  autoFocus
                  aria-label={`${STAFF_DEMO_CODE.length}-digit code`}
                  placeholder={"0".repeat(STAFF_DEMO_CODE.length)}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, ""));
                    setError(null);
                  }}
                  className={cn(
                    inputClass,
                    "tnum py-3 text-center text-[22px] tracking-[0.4em]"
                  )}
                />

            
                <ErrorNote error={error} />

                <Button type="submit" block size="lg" disabled={busy !== null}>
                  {busy === "code" ? "Signing in…" : "Verify and continue"}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  block
                  size="sm"
                  icon="arrow-left"
                  disabled={busy !== null}
                  onClick={() => {
                    setStep("signin");
                    setCode(STAFF_DEMO_CODE);
                    setError(null);
                  }}
                >
                  Use a different account
                </Button>
              </form>
            </>
          )}

          <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-[11px] leading-snug text-ink-4">
            <Icon name="shield" size={13} className="mt-px shrink-0 text-ink-4" />
            Access is limited to the Partnership team, and every decision is recorded
            against the reviewer who made it.
          </p>
        </div>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onLeaveConsole}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium text-ink-3 transition-colors hover:bg-muted-soft hover:text-ink"
          >
            <Icon name="arrow-left" size={13} />
            Not Grab staff? Go to the organizer portal
          </button>
          <p className="text-[11px] text-ink-4">
            Prototype — no real credentials are checked.
          </p>
        </div>
      </div>
    </div>
  );
}

/** A labelled box with the icon sitting inside it, on the left. */
function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: "mail" | "lock";
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-ink-2">{label}</span>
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
