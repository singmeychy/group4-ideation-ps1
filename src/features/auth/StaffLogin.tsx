import { useState, type FormEvent } from "react";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { Button } from "@/shared/ui/ui";
import {
  CODE_LENGTH,
  DEMO_PASSWORD,
  STAFF,
  STAFF_DOMAIN,
} from "@/features/auth/account";
import type { Account } from "@/features/auth/account";
import {
  resendStaffOtp,
  signInStaff,
  verifyStaffOtp,
} from "@/features/auth/authApi";
import { ApiError, isOffline } from "@/shared/api/api";
import { inputClass } from "@/shared/ui/styles";
import grabLogo from "@/assets/grab-logo.svg";
import BrandPanel from "@/shared/ui/BrandPanel";
import { cn } from "@/shared/ui/cn";

/**
 * The console is an internal tool, so unlike the organizer mini app it asks
 * who you are: a work address and a password.
 *
 * The door is the organizer's door with different words: the brand panel on
 * the left, the form on the right, so the two halves of the product are
 * recognisably one. Below `lg` the panel drops away and the card is the
 * screen.
 */
/** What the console is for, in the order a reviewer works through it. */
const STAFF_POINTS = [
  "Review proposals & fit scores",
  "Build tailored promo offers",
  "Approve & send agreements",
];

export default function StaffLogin({
  onSignIn,
}: {
  onSignIn: (account: Account) => void;
}) {
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  // The address and password start filled with the seeded reviewer, so a demo
  // does not stall at the door.
  const [email, setEmail] = useState(STAFF.email);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"signing-in" | "verifying" | "resending" | null>(
    null,
  );

  function fail(err: unknown) {
    if (isOffline(err)) {
      setError("Cannot reach the server. Is the API running?");
    } else if (err instanceof ApiError) {
      setError(err.message);
    } else {
      setError("Something went wrong. Try again.");
    }
  }

  async function submitSignIn(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address.includes("@")) {
      setError("Enter the email address on your console account.");
      return;
    }
    if (password.length < 8) {
      setError("Enter your password to continue.");
      return;
    }

    setError(null);
    setNotice(null);
    setBusy("signing-in");
    try {
      const res = await signInStaff(address, password);
      setPendingEmail(res.email);
      setCode("");
      setNotice("We sent a 6-digit verification code to your email.");
      setStep("otp");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function submitOtp(e: FormEvent) {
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
      onSignIn(await verifyStaffOtp(pendingEmail, digits));
    } catch (err) {
      fail(err);
      setBusy(null);
    }
  }

  async function handleResend() {
    setError(null);
    setNotice(null);
    setBusy("resending");
    try {
      await resendStaffOtp(pendingEmail);
      setCode("");
      setNotice("A new 6-digit code has been sent to your email.");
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
        badge="Partnership Console"
        headline="The Partnership team's console."
        points={STAFF_POINTS}
      />

      <div className="grid min-h-full place-items-center overflow-y-auto px-4 py-8 sm:py-12 lg:bg-surface lg:px-10">
        <div className="w-full max-w-[24.5rem]">
          <div className="rounded-card border border-line bg-surface p-6 shadow-soft sm:p-7 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <div className="mb-5 flex items-center gap-2.5 lg:hidden">
              <img
                src={grabLogo}
                alt="Grab"
                className="h-[19px] w-auto shrink-0"
              />
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-brand-dark">
                Internal
              </span>
            </div>

            {step === "otp" ? (
              <>
                <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
                  Verify your sign-in
                </h1>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
                  Enter the {CODE_LENGTH}-digit OTP sent to{" "}
                  <span className="break-all font-medium text-ink-2">
                    {pendingEmail}
                  </span>
                  .
                </p>

                <form onSubmit={submitOtp} className="mt-5 space-y-3">
                  <input
                    value={code}
                    inputMode="numeric"
                    maxLength={CODE_LENGTH}
                    autoFocus
                    autoComplete="one-time-code"
                    aria-label={`${CODE_LENGTH}-digit verification code`}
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

                  {notice && (
                    <p
                      role="status"
                      className="flex items-start gap-1.5 rounded-lg bg-brand-soft px-2.5 py-2 text-[12px] leading-snug text-brand-dark"
                    >
                      <Icon name="check" size={13} className="mt-px shrink-0" />
                      {notice}
                    </p>
                  )}
                  <ErrorNote error={error} />

                  <Button type="submit" block size="lg" disabled={working}>
                    {busy === "verifying" ? "Verifying…" : "Verify & sign in"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    block
                    size="sm"
                    disabled={working}
                    onClick={handleResend}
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
                    onClick={() => {
                      setStep("credentials");
                      setCode("");
                      setError(null);
                      setNotice(null);
                    }}
                  >
                    Back to sign in
                  </Button>
                </form>
              </>
            ) : (
              <>
                <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
                  Sign in to console
                </h1>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
                  Access internal proposal reviews, offers, and agreements.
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
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 transition-colors hover:bg-canvas hover:text-ink-2"
                    >
                      <Icon name={showPassword ? "eye-off" : "eye"} size={15} />
                    </button>
                  </Field>

                  <ErrorNote error={error} />

                  <Button type="submit" block size="lg" disabled={working}>
                    {busy === "signing-in" ? "Sending code…" : "Continue"}
                  </Button>
                </form>
              </>
            )}

            <p className="mt-6 flex items-start gap-2 border-t border-line pt-4 text-[11.5px] leading-snug text-ink-4">
              <Icon
                name="shield"
                size={13}
                className="mt-px shrink-0 text-ink-4"
              />
              Internal access · Every approval and offer decision is logged to
              your reviewer account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A labelled box with the icon sitting inside it, on the left. */
export function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-ink-2">
        {label}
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

export function ErrorNote({ error }: { error: string | null }) {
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
