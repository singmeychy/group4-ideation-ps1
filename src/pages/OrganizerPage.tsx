import { useState } from "react";
import GrabHome from "../components/GrabHome";
import PhoneFrame from "../components/PhoneFrame";
import OrganizerPortal from "../components/OrganizerPortal";

/**
 * The organizer starts where they already are — the Grab app — and the
 * "Partner with Grab" tile opens the Event Partner Portal: a third-party web
 * portal (operated by EventDesk) that fills the screen like any website.
 */
export default function OrganizerPage() {
  const [inPortal, setInPortal] = useState(false);

  return inPortal ? (
    <div className="animate-rise h-full">
      <OrganizerPortal onBackToApp={() => setInPortal(false)} />
    </div>
  ) : (
    <PhoneFrame>
      <GrabHome onOpenEvents={() => setInPortal(true)} />
    </PhoneFrame>
  );
}
