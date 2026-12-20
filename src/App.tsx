import { useEffect, useState } from "react";
import { ProposalProvider } from "./context/ProposalContext";
import GrabAppLogin from "./components/GrabAppLogin";
import OrganizerLogin from "./components/OrganizerLogin";
import PhoneFrame from "./components/PhoneFrame";
import StaffLogin from "./components/StaffLogin";
import NoAccess from "./components/NoAccess";
import OrganizerPage from "./pages/OrganizerPage";
import StaffPage from "./pages/StaffPage";
import type { Device, Role } from "./lib/roles";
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
 * A link shared out of the mini app (?view=desktop) should open the portal the
 * way a computer would show it, not the phone mockup.
 */
function deviceFromUrl(): Device {
  if (typeof window === "undefined") return "phone";
  return new URLSearchParams(window.location.search).get("view") === "desktop"
    ? "desktop"
    : "phone";
}

/**
 * Two portals behind one build: the organizer mini app at `/` and the internal
 * partnership console at `/console`. Each has its own door, and a session only
 * ever opens the portal it belongs to — there is no switch between them.
 */
export default function App() {
  /** Which portal this address asks for. */
  const [portal, setPortal] = useState<Role>(portalFromPath);
  const [session, setSession] = useState<Session | null>(loadSession);
  const device = deviceFromUrl();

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

  function signIn(role: Role) {
    const next: Session = { role, account: accountFor(role) };
    saveSession(next);
    setSession(next);
  }

  function signOut() {
    saveSession(null);
    setSession(null);
  }

  return (
    <ProposalProvider>
      <div className="scroll-quiet h-dvh overflow-y-auto bg-canvas">
        <Gate
          portal={portal}
          session={session}
          device={device}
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
  device,
  onSignIn,
  onSignOut,
  onGoToPortal,
}: {
  portal: Role;
  session: Session | null;
  device: Device;
  onSignIn: (role: Role) => void;
  onSignOut: () => void;
  onGoToPortal: (role: Role) => void;
}) {
  if (!session) {
    if (portal === "staff") {
      return (
        <StaffLogin
          onSignIn={() => onSignIn("staff")}
          onLeaveConsole={() => onGoToPortal("organizer")}
        />
      );
    }

    /*
     * Partnership is a mini app, so inside Grab there is nothing of its own to
     * sign in to: you sign in to the Grab app and the portal opens with that
     * account. On the web the same portal is its own site, so there it asks.
     */
    return device === "phone" ? (
      <PhoneFrame>
        <GrabAppLogin
          onSignIn={() => onSignIn("organizer")}
          onGoToConsole={() => onGoToPortal("staff")}
        />
      </PhoneFrame>
    ) : (
      <OrganizerLogin
        onSignIn={() => onSignIn("organizer")}
        onGoToConsole={() => onGoToPortal("staff")}
      />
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
    <OrganizerPage device={device} onSignOut={onSignOut} />
  );
}
