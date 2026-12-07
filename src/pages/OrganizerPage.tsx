import { useState } from "react";
import GrabHome from "../components/GrabHome";
import EventsHome from "../components/EventsHome";
import OrganizerForm from "../pages/OrganizerForm";
import OrganizerProposal from "../components/OrganizerProposal";
import OrganizerChat from "../components/OrganizerChat";

type Screen = "home" | "events" | "form" | "submitted" | "proposal" | "chat";

export default function OrganizerPage() {
  const [screen, setScreen] = useState<Screen>("home");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (screen === "home") {
    return <GrabHome onOpenEvents={() => setScreen("events")} />;
  }

  if (screen === "events") {
    return (
      <EventsHome
        onBack={() => setScreen("home")}
        onStart={() => setScreen("form")}
        onOpenProposal={(id) => {
          setSelectedId(id);
          setScreen("proposal");
        }}
        onOpenChat={() => setScreen("chat")}
      />
    );
  }

  if (screen === "proposal" && selectedId) {
    return (
      <OrganizerProposal
        proposalId={selectedId}
        onBack={() => setScreen("events")}
      />
    );
  }

  if (screen === "chat") {
    return <OrganizerChat onBack={() => setScreen("events")} />;
  }

  if (screen === "form") {
    return (
      <OrganizerForm
        onBack={() => setScreen("events")}
        onSubmitted={() => setScreen("submitted")}
      />
    );
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-6 text-center">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center text-3xl">
        ✅
      </div>
      <h2 className="mt-4 text-lg font-bold text-gray-900">Proposal submitted</h2>
      <p className="mt-1 text-sm text-gray-500">
        The Grab partnership team will review it and get back to you.
      </p>
      <button
        onClick={() => setScreen("events")}
        className="mt-6 px-6 py-2 rounded-xl bg-[#00B14F] text-white font-semibold"
      >
        View my proposals
      </button>
    </div>
  );
}