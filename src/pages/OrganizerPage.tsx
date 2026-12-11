import { useState } from "react";
import GrabHome from "../components/GrabHome";
import PhoneFrame from "../components/PhoneFrame";
import OrganizerPortal from "../components/OrganizerPortal";
import OrganizerLogin from "../components/OrganizerLogin";
import type { Device } from "../lib/roles";

/**
 * The organizer starts where they already are — the Grab app — and the
 * "Partnership" tile opens the portal as a mini app: it takes over the phone
 * screen the way any Grab mini app does. The same portal is a website, so
 * the demo can also show it as the organizer's browser sees it.
 */
export default function OrganizerPage({ device }: { device: Device }) {
  const [inPortal, setInPortal] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  if (device === "desktop") {
    return (
      <div className="animate-fade h-full">
        {signedIn ? (
          <OrganizerPortal layout="web" />
        ) : (
          <OrganizerLogin onSignIn={() => setSignedIn(true)} />
        )}
      </div>
    );
  }

  return (
    <PhoneFrame>
      {inPortal ? (
        <div className="animate-rise h-full">
          {signedIn ? (
            <OrganizerPortal onBackToApp={() => setInPortal(false)} />
          ) : (
            <OrganizerLogin
              onSignIn={() => setSignedIn(true)}
              onBack={() => setInPortal(false)}
            />
          )}
        </div>
      ) : (
        <GrabHome onOpenEvents={() => setInPortal(true)} />
      )}
    </PhoneFrame>
  );
}
