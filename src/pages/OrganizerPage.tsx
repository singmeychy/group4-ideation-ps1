import { useState } from "react";
import GrabHome from "../components/GrabHome";
import PartnershipApp from "../components/PartnershipApp";

export default function OrganizerPage() {
  const [inMiniApp, setInMiniApp] = useState(false);

  return inMiniApp ? (
    <PartnershipApp onExit={() => setInMiniApp(false)} />
  ) : (
    <GrabHome onOpenEvents={() => setInMiniApp(true)} />
  );
}
