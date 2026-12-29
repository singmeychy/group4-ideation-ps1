import { useState, type FormEvent } from "react";
import type { Account } from "@/features/auth/account";
import { changePassword } from "@/features/auth/authApi";
import { ErrorNote, Field } from "@/features/auth/StaffLogin";
import { ApiError, isOffline } from "@/shared/api/api";
import BrandPanel from "@/shared/ui/BrandPanel";
import Icon from "@/shared/ui/Icon";
import { inputClass } from "@/shared/ui/styles";
import { Button } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";
import grabLogo from "@/assets/grab-logo.svg";

const POINTS = [
  "Choose a password only you know",
  "Minimum 8 characters, different from your temporary one",
  "Unlocks full access to the Grab Partnership Console",
];

export default function ForceChangePassword({
  account,
  onComplete,
  onSignOut,
}: {
  account: Account;
  onComplete: (updated: Account) => void;
  onSignOut: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (currentPassword.length < 8) {
      setError("Enter your current temporary password.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Choose a new password of at least 8 characters.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Choose a new password different from your temporary password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const updated = await changePassword(currentPassword, newPassword);
      onComplete(updated);
    } catch (err) {
      if (isOffline(err)) {
        setError("Cannot reach the server. Is the API running?");
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Something went wrong. Try again.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="h-full lg:grid lg:grid-cols-[1.08fr_1fr]">
      <BrandPanel
        badge="Account Security"
        headline="Set your private password."
        points={POINTS}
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
                Security
              </span>
            </div>

            <h1 className="text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
              Change your password
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">
              Signed in as{" "}
              <span className="font-medium text-ink-2">{account.email}</span>.
              Replace your temporary password before continuing.
            </p>

            <form onSubmit={submit} className="mt-5 space-y-3">
              <Field label="Temporary password" icon="lock">
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setError(null);
                  }}
                  className={cn(inputClass, "pl-9 pr-10")}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 transition-colors hover:bg-canvas hover:text-ink-2"
                >
                  <Icon name={showCurrent ? "eye-off" : "eye"} size={15} />
                </button>
              </Field>

              <Field label="New password" icon="lock">
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setError(null);
                  }}
                  className={cn(inputClass, "pl-9 pr-10")}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 transition-colors hover:bg-canvas hover:text-ink-2"
                >
                  <Icon name={showNew ? "eye-off" : "eye"} size={15} />
                </button>
              </Field>

              <Field label="Confirm new password" icon="lock">
                <input
                  type={showNew ? "text" : "password"}
                  value={confirmPassword}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError(null);
                  }}
                  className={cn(inputClass, "pl-9")}
                />
              </Field>

              <ErrorNote error={error} />

              <Button type="submit" block size="lg" disabled={busy}>
                {busy ? "Updating password…" : "Update password & continue"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                block
                size="sm"
                disabled={busy}
                onClick={onSignOut}
              >
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
