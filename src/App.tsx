import { useState, type ReactNode } from "react";
import { ProposalProvider } from "./context/ProposalContext";
import RoleSwitcher from "./components/RoleSwitcher";
import PhoneFrame from "./components/PhoneFrame";
import OrganizerPage from "./pages/OrganizerPage";
// import AttendeePage from "./pages/AttendeePage";
import StaffPage from "./pages/StaffPage";
import type { Role } from "./lib/roles";
import { cn } from "./lib/cn";

export default function App() {
  const [role, setRole] = useState<Role>("organizer");

  return (
    <ProposalProvider>
      <div className="flex h-dvh flex-col bg-canvas">
        <RoleSwitcher role={role} onChange={setRole} />

        {/*
          All three roles stay mounted and the inactive ones are hidden, so
          switching roles mid-demo never loses the screen you were on.
        */}
        <main className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
          <RoleView active={role === "organizer"}>
            <PhoneFrame>
              <OrganizerPage />
            </PhoneFrame>
          </RoleView>

          <RoleView active={role === "staff"}>
            <StaffPage />
          </RoleView>

          {/* <RoleView active={role === "attendee"}>
            <PhoneFrame>
              <AttendeePage />
            </PhoneFrame>
          </RoleView> */}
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
