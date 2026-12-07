import { useState } from "react";
import { useProposals } from "../context/ProposalContext";
import { totalScore, fitLabel } from "../lib/score";
import { staffStatus } from "../lib/status";
import ProposalDetail from "../components/ProposalDetail";
import ChatThread from "../components/ChatThread";

export default function StaffPage() {
  const { proposals, messages } = useProposals();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Unscored (just submitted) first, then highest fit score
  const sorted = [...proposals].sort((a, b) => {
    const sa = a.scores ? totalScore(a.scores) : 101;
    const sb = b.scores ? totalScore(b.scores) : 101;
    return sb - sa;
  });

  const selected = proposals.find((p) => p.id === selectedId) ?? null;

  const generalThread = messages.filter((m) => m.proposalId === "general");
  const lastGeneral = generalThread[generalThread.length - 1];

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">
      {/* Queue (hidden on small screens once something is selected) */}
      <div className={selectedId ? "hidden lg:block" : ""}>
        {/* General inquiries */}
        <button
          onClick={() => setSelectedId("general")}
          className={`w-full text-left bg-white rounded-xl border p-4 mb-5 ${
            selectedId === "general" ? "border-[#00B14F] ring-1 ring-[#00B14F]" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-gray-900">💬 General inquiries</p>
            <span className="text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5">
              {generalThread.length} msgs
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1 truncate">
            {lastGeneral ? lastGeneral.text : "No messages yet"}
          </p>
        </button>

        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-800">Today's proposals</h2>
          <span className="text-xs bg-gray-200 rounded-full px-3 py-1 text-gray-600">
            Sorted by fit
          </span>
        </div>

        <div className="space-y-3">
          {sorted.map((p) => {
            const score = p.scores ? totalScore(p.scores) : null;
            const status = staffStatus[p.status];
            const active = p.id === selectedId;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left bg-white rounded-xl border p-4 ${
                  active ? "border-[#00B14F] ring-1 ring-[#00B14F]" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-gray-900">{p.eventName}</p>
                  <p className="font-bold text-gray-800">{score ?? "—"}</p>
                </div>
                <div className="h-2 bg-gray-100 rounded-full mt-2">
                  <div
                    className="h-2 bg-[#00B14F] rounded-full"
                    style={{ width: `${score ?? 0}%` }}
                  />
                </div>
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className="text-gray-500">
                    {score !== null ? fitLabel(score) : "Not scored yet"}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full ${status.className}`}>
                    {status.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detail (hidden on small screens until something is selected) */}
      <div className={selectedId ? "" : "hidden lg:block"}>
        <button
          onClick={() => setSelectedId(null)}
          className="lg:hidden mb-3 text-sm text-[#00B14F]"
        >
          ‹ Back to queue
        </button>

        {selectedId === "general" ? (
          <div className="space-y-3">
            <h3 className="text-xl font-bold text-gray-900">General inquiries</h3>
            <p className="text-sm text-gray-500">
              Questions from organizers who haven't submitted a proposal yet.
            </p>
            <ChatThread proposalId="general" as="staff" tall />
          </div>
        ) : selected ? (
          <ProposalDetail key={selected.id} proposal={selected} />
        ) : (
          <div className="h-full min-h-[300px] flex items-center justify-center text-gray-400 border-2 border-dashed rounded-xl">
            Select a proposal to review
          </div>
        )}
      </div>
    </div>
  );
}