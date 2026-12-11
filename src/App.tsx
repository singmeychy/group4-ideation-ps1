import { useState, type ReactNode } from "react";
import { ProposalProvider } from "./context/ProposalContext";
import RoleSwitcher from "./components/RoleSwitcher";
import OrganizerPage from "./pages/OrganizerPage";
import StaffPage from "./pages/StaffPage";
import type { Device, Role } from "./lib/roles";
import { cn } from "./lib/cn";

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

export default function App() {
  const [role, setRole] = useState<Role>("organizer");
  /** Which door the organizer demo comes through: the Grab app, or a browser. */
  const [device, setDevice] = useState<Device>(deviceFromUrl);

  return (
    <ProposalProvider>
      <div className="flex h-dvh flex-col bg-canvas">
        <RoleSwitcher
          role={role}
          onChange={setRole}
          device={device}
          onDeviceChange={setDevice}
        />

        {/*
          Both roles stay mounted and the inactive one is hidden, so
          switching roles mid-demo never loses the screen you were on.
        */}
        <main className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
          <RoleView active={role === "organizer"}>
            <OrganizerPage device={device} />
          </RoleView>

          <RoleView active={role === "staff"}>
            <StaffPage />
          </RoleView>
        </main>
      </div>
    </ProposalProvider>
  );
}

function RoleView({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("h-full", !active && "hidden")} aria-hidden={!active}>
      {children}
    </div>
  );
}
