import { useState } from "react";
import Icon from "./Icon";
import { Avatar, Button } from "./ui";
import { ME_TONE, ORGANIZER } from "../lib/account";
import grabLogo from "../assets/grab-logo.svg";

/**
 * The organizer's door on the web, at eventdesk.com. Inside the Grab app this
 * screen never appears: there the mini app inherits the Grab account and the
 * sign-in that matters is Grab's own (see GrabAppLogin). On the web the portal
 * is its own site, so it confirms the Grab account it is about to act as.
 */
export default function OrganizerLogin({
  onSignIn,
  onGoToConsole,
}: {
  onSignIn: () => void;
  onGoToConsole: () => void;
}) {
  const [busy, setBusy] = useState(false);

  function enter() {
    setBusy(true);
    // A short pause so the handover reads as a real check, not a toggle.
    setTimeout(onSignIn, 450);
  }

  return (
    <div className="grid min-h-full place-items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[25rem]">
        <div className="rounded-card border border-line bg-surface p-6 shadow-soft sm:p-7">
          <div className="flex items-center gap-2.5">
            <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
            <span className="rounded-full bg-muted-soft px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-ink-3">
              Partnership
            </span>
          </div>

          <h1 className="mt-4 text-[19px] font-semibold leading-tight text-ink">
            Event Partner Portal
          </h1>
          <p className="mt-1 text-[13px] leading-snug text-ink-3">
            The same portal as the Partnership mini app in Grab, on a bigger screen. Continue
            with your Grab account.
          </p>

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-line bg-canvas p-3">
            <Avatar name={ORGANIZER.name} size={38} tone={ME_TONE} />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-medium text-ink">{ORGANIZER.name}</p>
              <p className="truncate text-[12px] text-ink-3">{ORGANIZER.email}</p>
            </div>
          </div>

          <Button
            block
            size="lg"
            className="mt-3"
            disabled={busy}
            onClick={enter}
            iconRight={busy ? undefined : "arrow-right"}
          >
            {busy ? "Opening…" : `Continue as ${ORGANIZER.name.split(" ")[0]}`}
          </Button>

          <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-[11px] leading-snug text-ink-4">
            <Icon name="shield" size={13} className="mt-px shrink-0 text-ink-4" />
            This portal shows your own proposals only. Grab's review console is a separate
            sign-in.
          </p>
        </div>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onGoToConsole}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium text-ink-3 transition-colors hover:bg-muted-soft hover:text-ink"
          >
            <Icon name="lock" size={13} />
            Grab staff? Open the review console
          </button>
        </div>
      </div>
    </div>
  );
}
