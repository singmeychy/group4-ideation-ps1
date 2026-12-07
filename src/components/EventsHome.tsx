import { useProposals } from "../context/ProposalContext";
import type { ProposalStatus } from "../types/proposal";

interface Props {
  onBack: () => void;
  onStart: () => void;
  onOpenProposal: (id: string) => void;
  onOpenChat: () => void;
}

const steps = [
  { icon: "📝", title: "Submit", text: "Tell us about your event and what you need" },
  { icon: "🔍", title: "Grab reviews", text: "Our partnership team evaluates your proposal" },
  { icon: "🎟️", title: "Claim codes", text: "Once approved, claim promo codes in the app" },
];

const lookFor = [
  "Attendees likely to ride with Grab (students, young adults)",
  "Visibility for Grab at your event (booth, logo, banner)",
  "A fair exchange for both sides",
  "Plans for more events in the future",
];

const statusStyle: Record<ProposalStatus, { label: string; className: string }> = {
  new: { label: "Under review", className: "bg-yellow-100 text-yellow-700" },
  negotiating: { label: "In discussion", className: "bg-blue-100 text-blue-700" },
  approved: { label: "Approved", className: "bg-green-100 text-green-700" },
  rejected: { label: "Not selected", className: "bg-gray-100 text-gray-600" },
};

export default function EventsHome({ onBack, onStart, onOpenProposal, onOpenChat }: Props) {
  const { proposals, messages } = useProposals();
  const mine = proposals.filter((p) => p.isMine);
  const generalThread = messages.filter((m) => m.proposalId === "general");
  const lastGeneral = generalThread[generalThread.length - 1];

  return (
    <div className="min-h-full flex flex-col bg-gray-50">
      <div className="px-4 pt-2 pb-3 bg-white border-b flex items-center gap-2">
        <button onClick={onBack} className="text-[#00B14F] text-xl">
          ‹
        </button>
        <h2 className="font-bold text-gray-900">Events</h2>
      </div>

      <div className="flex-1 px-4 py-4 space-y-5">
        {/* Hero */}
        <div className="rounded-2xl bg-gradient-to-r from-[#006b3c] to-[#00a35a] text-white p-4">
          <p className="text-lg font-bold">Partner with Grab for your event</p>
          <p className="text-sm opacity-90 mt-1">
            Get promo codes for your guests and make it easy for them to get there.
          </p>
        </div>

                {/* Chat with Grab */}
        <button
          onClick={onOpenChat}
          className="w-full bg-white rounded-xl p-3 shadow-sm flex items-center gap-3 text-left border border-[#00B14F]/30"
        >
          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-xl">
            💬
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900">Chat with Grab Partnership Team</p>
            <p className="text-xs text-gray-500 truncate">
              {lastGeneral ? lastGeneral.text : "Ask a question before you apply"}
            </p>
          </div>
          <span className="text-[#00B14F] text-xl">›</span>
        </button>

        {/* How it works */}
        <div>
          <h3 className="font-semibold text-gray-900 mb-2">How it works</h3>
          <div className="grid grid-cols-3 gap-2">
            {steps.map((s) => (
              <div key={s.title} className="bg-white rounded-xl p-3 text-center shadow-sm">
                <div className="text-2xl">{s.icon}</div>
                <p className="text-xs font-semibold mt-1">{s.title}</p>
                <p className="text-[10px] text-gray-500 mt-1 leading-tight">{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* What Grab looks for */}
        <div>
          <h3 className="font-semibold text-gray-900 mb-2">What Grab looks for</h3>
          <ul className="bg-white rounded-xl p-3 shadow-sm space-y-2">
            {lookFor.map((item) => (
              <li key={item} className="text-xs text-gray-700 flex gap-2">
                <span className="text-[#00B14F]">✓</span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* My proposals */}
        <div>
          <h3 className="font-semibold text-gray-900 mb-2">My proposals</h3>
          {mine.length === 0 ? (
            <p className="text-xs text-gray-500 bg-white rounded-xl p-3 shadow-sm">
              You haven't submitted a proposal yet.
            </p>
          ) : (
            <div className="space-y-2">
              {mine.map((p) => {
                const s = statusStyle[p.status];
                return (
                  <button
                    key={p.id}
                    onClick={() => onOpenProposal(p.id)}
                    className="w-full text-left bg-white rounded-xl p-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">{p.eventName}</p>
                      <span className={`text-[10px] px-2 py-1 rounded-full ${s.className}`}>
                        {s.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{p.date} · {p.location}</p>
                    <p className="text-xs text-[#00B14F] font-semibold mt-2">
                      {p.status === "approved" ? "Claim promo codes ›" : "💬 Chat with Grab ›"}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 bg-white border-t p-4">
        <button
          onClick={onStart}
          className="w-full py-3 rounded-xl font-semibold text-white bg-[#00B14F]"
        >
          Submit a proposal
        </button>
      </div>
    </div>
  );
}