import { useProposals } from "../context/ProposalContext";
import { organizerStatus } from "../lib/status";
import ChatThread from "./ChatThread";

interface Props {
  proposalId: string;
  onBack: () => void;
}

export default function OrganizerProposal({ proposalId, onBack }: Props) {
  const { proposals, dispatch } = useProposals();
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

        {p.status === "approved" && !p.promo && (
          <button
            onClick={() => dispatch({ type: "claimPromo", id: p.id })}
            className="w-full py-3 rounded-xl bg-[#00B14F] text-white font-semibold"
          >
            Claim promo codes
          </button>
        )}

        {p.promo && (
          <div className="rounded-xl border-2 border-dashed border-[#00B14F] bg-green-50 p-4 text-center">
            <p className="text-xs text-gray-500">Your promo code</p>
            <p className="text-2xl font-extrabold tracking-widest text-[#00B14F]">
              {p.promo.code}
            </p>
            <p className="text-sm text-gray-700 mt-1">{p.promo.discount}</p>
            <p className="text-xs text-gray-500 mt-2">
              {p.promo.redeemed} / {p.promo.quantity} used · Share this code with your guests
            </p>
          </div>
        )}

        <ChatThread proposalId={p.id} as="organizer" />
      </div>
    </div>
  );
}