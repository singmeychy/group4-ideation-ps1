import { useEffect, useState } from "react";
import { ProposalProvider } from "./context/ProposalContext";
import OrganizerAuth from "./components/OrganizerAuth";
import StaffLogin from "./components/StaffLogin";
import NoAccess from "./components/NoAccess";
import OrganizerPortal from "./components/OrganizerPortal";
import StaffPage from "./pages/StaffPage";
import type { Account } from "./lib/account";
import type { Role } from "./lib/roles";
import {
  accountFor,
  canOpen,
  loadSession,
  pathForRole,
  portalFromPath,
  saveSession,
  type Session,
} from "./lib/session";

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
 */
export default function App() {
  /** Which portal this address asks for. */
  const [portal, setPortal] = useState<Role>(portalFromPath);
  const [session, setSession] = useState<Session | null>(loadSession);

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

  /** An organizer brings their own account; the console's reviewer is fixed. */
  function signIn(role: Role, account?: Account) {
    const next: Session = { role, account: account ?? accountFor(role) };
    saveSession(next);
    setSession(next);
  }

  function signOut() {
    saveSession(null);
    setSession(null);
  }

  return (
    <ProposalProvider>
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
  onSignIn: (role: Role, account?: Account) => void;
  onSignOut: () => void;
  onGoToPortal: (role: Role) => void;
}) {
  // The address alone decides which sign-in you are shown.
  if (!session) {
    return portal === "staff" ? (
      <StaffLogin onSignIn={() => onSignIn("staff")} />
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

  return portal === "staff" ? (
    <StaffPage onSignOut={onSignOut} />
  ) : (
    <div className="h-full">
      <OrganizerPortal account={session.account} onSignOut={onSignOut} />
    </div>
  );
}
