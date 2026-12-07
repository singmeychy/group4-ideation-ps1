import { ProposalProvider } from "./context/ProposalContext";
import { useState } from "react";
import RoleSwitcher, { type Role } from "./components/RoleSwitcher";
import PhoneFrame from "./components/PhoneFrame";
import OrganizerPage from "./pages/OrganizerPage";
import AttendeePage from "./pages/AttendeePage";
import StaffPage from "./pages/StaffPage";

export default function App() {
  const [role, setRole] = useState<Role>("organizer");

    return (
    <ProposalProvider>
      <div className="h-dvh flex flex-col bg-gray-100">
        <RoleSwitcher role={role} onChange={setRole} />

        <div className="flex-1 min-h-0 overflow-y-auto">
          {role === "organizer" && (
            <PhoneFrame>
              <OrganizerPage />
            </PhoneFrame>
          )}
          {role === "attendee" && (
            <PhoneFrame>
              <AttendeePage />
            </PhoneFrame>
          )}
          {role === "staff" && <StaffPage />}
        </div>
      </div>
    </ProposalProvider>
  );
}