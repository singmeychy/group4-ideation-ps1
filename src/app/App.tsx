import { useEffect, useState } from "react";
import { ProposalProvider } from "@/store/ProposalContext";
import OrganizerAuth from "@/features/auth/OrganizerAuth";
import StaffLogin from "@/features/auth/StaffLogin";
import ForceChangePassword from "@/features/auth/ForceChangePassword";
import NoAccess from "@/features/auth/NoAccess";
import OrganizerPortal from "@/features/proposals/OrganizerPortal";
import StaffPage from "@/features/staff/StaffPage";
import type { Account } from "@/features/auth/account";
import type { Role } from "@/features/auth/roles";
import {
  canOpen,
  pathForRole,
  portalFromPath,
  restoreSession,
  type Session,
} from "@/features/auth/session";
import { signOut as signOutApi } from "@/features/auth/authApi";
import { onSessionLost } from "@/shared/api/api";

/**
 * Two portals behind one build, told apart by the address:
 *
 *   /        the organizer's Event Partner Portal
 *   /admin   the internal partnership admin console
 *
 * Each address shows its own sign-in and nothing else — no screen offers a
 * way across — and a session only ever opens the portal it belongs to.
 *
 * The organizer portal is a responsive web app, built to be embedded in the
 * Grab app later as a mini app; nothing here simulates the Grab app itself.
 *
 * Whether there is a session is the API's answer, not this app's. A browser
 * that has signed in before asks on load, which is why the first paint is a
 * short wait rather than a door that might flash up and vanish.
 */
export default function App() {
  /** Which portal this address asks for. */
  const [portal, setPortal] = useState<Role>(portalFromPath);
  const [session, setSession] = useState<Session | null>(null);
  const [restoring, setRestoring] = useState(true);

  // Signed out in another tab, expired, or replaced by another sign-in.
  useEffect(() => onSessionLost(() => setSession(null)), []);

  // Asked once, on load. A browser that never signed in makes no request.
  useEffect(() => {
    let live = true;
    void restoreSession()
      .then((found) => {
        if (live) setSession(found);
      })
      .finally(() => {
        if (live) setRestoring(false);
      });
    return () => {
      live = false;
    };
  }, []);

  // The browser's own Back and Forward move between the two doors.
  useEffect(() => {
    const onPop = () => setPortal(portalFromPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function goToPortal(next: Role) {
    window.history.pushState(null, "", pathForRole(next));
    setPortal(next);
  }

  /**
   * Called by a door that has already signed in: the token is kept, and
   * the account it hands over is the one the API returned.
   */
  function signIn(role: Role, account: Account) {
    setSession({ role, account });
  }

  /**
   * Ends the session on the server too, so the refresh token is revoked
   * rather than left alive until it expires. The local state clears either
   * way — someone who clicked sign out is signed out of this tab regardless.
   */
  function signOut() {
    setSession(null);
    void signOutApi();
  }

  // A blank canvas rather than a spinner: the wait is one request long, and a
  // spinner that appears for 80ms reads as a glitch.
  if (restoring) return <div className="h-dvh bg-canvas" />;

  return (
    <ProposalProvider role={session?.role ?? null}>
      <div className="h-dvh bg-canvas">
        <Gate
          portal={portal}
          session={session}
          onSignIn={signIn}
          onSignOut={signOut}
          onGoToPortal={goToPortal}
        />
      </div>
    </ProposalProvider>
  );
}

/**
 * The access check, in one place and on every render: no session shows that
 * portal's door, the wrong role is refused, and only a matching session gets
 * the screens behind it.
 */
function Gate({
  portal,
  session,
  onSignIn,
  onSignOut,
  onGoToPortal,
}: {
  portal: Role;
  session: Session | null;
  onSignIn: (role: Role, account: Account) => void;
  onSignOut: () => void;
  onGoToPortal: (role: Role) => void;
}) {
  // The address alone decides which sign-in you are shown.
  if (!session) {
    return portal === "staff" ? (
      <StaffLogin onSignIn={(account) => onSignIn("staff", account)} />
    ) : (
      <OrganizerAuth onSignIn={(account) => onSignIn("organizer", account)} />
    );
  }

  if (!canOpen(session, portal)) {
    return (
      <NoAccess
        session={session}
        portal={portal}
        onGoToMyPortal={() => onGoToPortal(session.role)}
        onSignOut={onSignOut}
      />
    );
  }

  if (session.account.mustChangePassword) {
    return (
      <ForceChangePassword
        account={session.account}
        onComplete={(updated) => onSignIn(session.role, updated)}
        onSignOut={onSignOut}
      />
    );
  }

  return portal === "staff" ? (
    <StaffPage account={session.account} onSignOut={onSignOut} />
  ) : (
    <div className="h-full">
      <OrganizerPortal account={session.account} onSignOut={onSignOut} />
    </div>
  );
}
