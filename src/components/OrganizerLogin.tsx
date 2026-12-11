import { useState, type FormEvent } from "react";
import Icon from "./Icon";
import { Button } from "./ui";
import { ErrorNote, Field } from "./StaffLogin";
import { ORGANIZER, ORGANIZER_DEMO_PASSWORD } from "../lib/account";
import { inputClass } from "../lib/styles";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

type Mode = "signin" | "signup";

/** The organizer's door into the portal: sign in, or create an account. */
export default function OrganizerLogin({
  onSignIn,
  onBack,
}: {
  onSignIn: () => void;
  onBack?: () => void;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  const [email, setEmail] = useState(ORGANIZER.email);
  const [password, setPassword] = useState(ORGANIZER_DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** A new account starts empty; going back to sign in brings the demo account back. */
  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setShowPassword(false);
    if (next === "signup") {
      setEmail("");
      setPassword("");
    } else {
      setEmail(ORGANIZER.email);
      setPassword(ORGANIZER_DEMO_PASSWORD);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "signup" && (!name.trim() || !org.trim())) {
      setError("Enter your name and organization.");
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email.trim())) {
      setError("Enter the email you use for your events.");
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (password.length < 4) {
      setError("Enter your password to continue.");
      return;
    }
    setError(null);
    setBusy(true);
    setTimeout(onSignIn, 600);
  }

  return (
    <div className="grid min-h-full place-items-center bg-canvas px-4 py-8 sm:py-12">
      <div className="w-full max-w-[25rem]">
        <div className="rounded-card border border-line bg-surface p-6 shadow-soft sm:p-7">
          <div className="flex items-center gap-2.5">
            <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-brand-dark">
              Partner
            </span>
          </div>

          <h1 className="mt-4 text-[19px] font-semibold leading-tight text-ink">
            Event Partner Portal
          </h1>

          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-muted-soft p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchTo(m)}
                className={cn(
                  "h-8 rounded-md text-[13px] font-medium transition-colors",
                  mode === m ? "bg-surface text-ink shadow-soft" : "text-ink-3 hover:text-ink"
                )}
              >
                {m === "signin" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-4 space-y-3">
            {mode === "signup" && (
              <>
                <Field label="Your name" icon="users">
                  <input
                    value={name}
                    autoComplete="name"
                    placeholder="Full name"
                    onChange={(e) => {
                      setName(e.target.value);
                      setError(null);
                    }}
                    className={cn(inputClass, "pl-9")}
                  />
                </Field>
                <Field label="Organization" icon="store">
                  <input
                    value={org}
                    autoComplete="organization"
                    placeholder="Company, school or club"
                    onChange={(e) => {
                      setOrg(e.target.value);
                      setError(null);
                    }}
                    className={cn(inputClass, "pl-9")}
                  />
                </Field>
              </>
            )}

            <Field label="Email" icon="mail">
              <input
                type="email"
                value={email}
                autoComplete="username"
                placeholder="you@yourorg.com"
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
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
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

            <Button type="submit" block size="lg" disabled={busy}>
              {busy
                ? mode === "signin"
                  ? "Signing in…"
                  : "Creating account…"
                : mode === "signin"
                  ? "Sign in"
                  : "Create account"}
            </Button>

            {onBack && (
              <Button
                type="button"
                variant="ghost"
                block
                size="sm"
                icon="arrow-left"
                disabled={busy}
                onClick={onBack}
              >
                Back to Grab
              </Button>
            )}
          </form>
        </div>

        <p className="mt-3 text-center text-[11px] text-ink-4">
          Prototype — no real credentials are checked.
        </p>
      </div>
    </div>
  );
}
