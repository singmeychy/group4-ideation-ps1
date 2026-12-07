import { useState } from "react";
import { useProposals } from "../context/ProposalContext";

export default function AttendeePage() {
  const { proposals, dispatch } = useProposals();
  const [usedIds, setUsedIds] = useState<string[]>([]);

  const withPromo = proposals.filter((p) => p.promo);

  function usePromo(id: string) {
    dispatch({ type: "redeemPromo", id });
    setUsedIds((prev) => [...prev, id]);
  }

  return (
    <div className="min-h-full flex flex-col bg-gray-50">
      <div className="px-4 pt-2 pb-3 bg-white border-b">
        <h2 className="font-bold text-gray-900">Notifications</h2>
      </div>

      <div className="flex-1 px-4 py-4 space-y-3">
        {withPromo.length === 0 && (
          <div className="text-center text-sm text-gray-500 mt-10">
            <p className="text-3xl mb-2">🔔</p>
            <p>No event promos yet.</p>
            <p className="text-xs mt-1">
              Approve a proposal as Grab Staff, then claim the codes as the Organizer.
            </p>
          </div>
        )}

        {withPromo.map((p) => {
          const used = usedIds.includes(p.id);
          return (
            <div key={p.id} className="bg-white rounded-2xl shadow-sm p-4">
              <p className="text-[10px] text-gray-400">Grab · Event promo</p>
              <p className="font-semibold text-gray-900 mt-1">
                🎪 {p.eventName} is coming up!
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {p.date} · {p.location}
              </p>

              <div className="mt-3 rounded-xl border-2 border-dashed border-[#00B14F] bg-green-50 p-3 text-center">
                <p className="text-xs text-gray-500">Ride there with Grab</p>
                <p className="text-xl font-extrabold tracking-widest text-[#00B14F]">
                  {p.promo!.code}
                </p>
                <p className="text-xs text-gray-700">{p.promo!.discount}</p>
              </div>

              <button
                onClick={() => usePromo(p.id)}
                disabled={used}
                className="mt-3 w-full py-2 rounded-xl bg-[#00B14F] text-white text-sm font-semibold disabled:bg-gray-300"
              >
                {used ? "Applied to your ride ✓" : "Book a ride with this promo"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}