import { useState } from "react";
import GrabHome from "../components/GrabHome";
import PhoneFrame from "../components/PhoneFrame";
import OrganizerPortal from "../components/OrganizerPortal";
import type { Device } from "../lib/roles";

/**
 * The organizer starts where they already are — the Grab app — and the
 * "Partnership" tile opens the portal as a mini app: it takes over the phone
 * screen the way any Grab mini app does. The same portal is a website, so
 * the demo can also show it as the organizer's browser sees it.
 */
export default function OrganizerPage({
  device,
  onSignOut,
}: {
  device: Device;
  onSignOut: () => void;
}) {
  const [inPortal, setInPortal] = useState(false);

  if (device === "desktop") {
    return (
      <div className="animate-fade h-full">
        <OrganizerPortal layout="web" onSignOut={onSignOut} />
      </div>
    );
  }

  return (
    <PhoneFrame>
      {inPortal ? (
        <div className="animate-rise h-full">
          <OrganizerPortal onBackToApp={() => setInPortal(false)} onSignOut={onSignOut} />
        </div>
      ) : (
        <GrabHome onOpenEvents={() => setInPortal(true)} />
      )}
    </PhoneFrame>
  );
}
