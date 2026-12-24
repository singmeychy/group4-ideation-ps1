import Icon from "@/shared/ui/Icon";
import { Button } from "@/shared/ui/ui";
import type { Role } from "@/features/auth/roles";
import type { Session } from "@/features/auth/session";

/** "an event organizer", "a partnership reviewer". */
const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;

/**
 * Each portal names an account by what it signs in with: the organizer by
 * mobile number, the console by work address. Showing the other one back is
 * how you get "that isn't me" from someone who is in fact signed in.
 */
const signedInAs = ({ role, account }: Session) =>
  role === "organizer" ? account.phone : account.email;

const PORTAL_NAMES: Record<Role, string> = {
  organizer: "organizer portal",
  staff: "admin console",
};

/**
 * Someone signed in reached the other portal's address. Refusing is the point,
 * so the screen says plainly whose account is in the way and offers the two
 * honest ways out: go where this account belongs, or sign out and use another.
 */
export default function NoAccess({
  session,
  portal,
  onGoToMyPortal,
  onSignOut,
}: {
  session: Session;
  portal: Role;
  onGoToMyPortal: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="grid min-h-full place-items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[25rem] rounded-card border border-line bg-surface p-6 text-center shadow-soft sm:p-7">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-warn-soft text-warn">
          <Icon name="lock" size={22} />
        </span>

        <h1 className="mt-4 text-[19px] font-semibold leading-tight text-ink">
          You don't have access to the {PORTAL_NAMES[portal]}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
          You're signed in as{" "}
          <span className="font-medium text-ink-2">{signedInAs(session)}</span>,{" "}
          {withArticle(session.account.role.toLowerCase())}. That account opens the{" "}
          {PORTAL_NAMES[session.role]} only.
        </p>

        <div className="mt-5 space-y-2">
          <Button block size="lg" icon="arrow-right" onClick={onGoToMyPortal}>
            Go to my {PORTAL_NAMES[session.role]}
          </Button>
          <Button block variant="secondary" icon="log-out" onClick={onSignOut}>
            Sign out and use another account
          </Button>
        </div>
      </div>
    </div>
  );
}
