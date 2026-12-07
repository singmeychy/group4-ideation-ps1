import { useProposals } from "../context/ProposalContext";
import { organizerStatus } from "../lib/status";
import ChatThread from "./ChatThread";

interface Props {
  proposalId: string;
  onBack: () => void;
}

export default function OrganizerProposal({ proposalId, onBack }: Props) {
  const { proposals } = useProposals();
  const p = proposals.find((x) => x.id === proposalId);
  if (!p) return null;

  const s = organizerStatus[p.status];

  return (
    <div className="min-h-full flex flex-col bg-gray-50">
      <div className="px-4 pt-2 pb-3 bg-white border-b flex items-center gap-2">
        <button onClick={onBack} className="text-[#00B14F] text-xl">
          ‹
        </button>
        <h2 className="font-bold text-gray-900 flex-1 truncate">{p.eventName}</h2>
        <span className={`text-[10px] px-2 py-1 rounded-full ${s.className}`}>{s.label}</span>
      </div>

      <div className="flex-1 px-4 py-4 space-y-4">
        <div className="bg-white rounded-xl p-3 shadow-sm text-xs text-gray-700 space-y-1">
          <p>📅 {p.date} · 📍 {p.location}</p>
          <p>👥 {p.audienceSize} guests</p>
          <p>🎟️ Ask: {p.keyAsk}</p>
          <p>🤝 Offer: {p.inReturn}</p>
        </div>

        {p.status === "approved" && (
          <button className="w-full py-3 rounded-xl bg-[#00B14F] text-white font-semibold">
            Claim promo codes
          </button>
        )}

        <ChatThread proposalId={p.id} as="organizer" />
      </div>
    </div>
  );
}