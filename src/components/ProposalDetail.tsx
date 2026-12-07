import ChatThread from "./ChatThread";
import { useEffect, useState } from "react";
import { useProposals } from "../context/ProposalContext";
import type { Proposal, Scores } from "../types/proposal";
import { WEIGHTS, totalScore, fitLabel, estimateScores } from "../lib/score";
import { staffStatus } from "../lib/status";


const scoreLabels: Record<keyof Scores, string> = {
  audienceFit: "Audience fit",
  ridePotential: "Ride potential",
  visibility: "Brand visibility",
  mutualBenefit: "Mutual benefit",
  longTerm: "Long-term potential",
};

export default function ProposalDetail({ proposal }: { proposal: Proposal }) {
  const { dispatch } = useProposals();
  const [extracting, setExtracting] = useState(false);

  const hasScores = !!proposal.scores;

  useEffect(() => {
    if (hasScores) {
      setExtracting(false);
      return;
    }
    setExtracting(true);
    const timer = setTimeout(() => {
      dispatch({
        type: "setScores",
        id: proposal.id,
        scores: estimateScores(proposal),
      });
      setExtracting(false);
    }, 1800);
    return () => clearTimeout(timer);
  }, [proposal.id, hasScores]);

  const fields = [
    ["Event & date", `${proposal.eventName} · ${proposal.date}`],
    ["Location", proposal.location],
    [
      "Audience",
      `${proposal.audienceType || "Not specified"} · ${proposal.audienceSize} guests`,
    ],
    ["Key ask", proposal.keyAsk],
    ["In return", proposal.inReturn],
    ["Visibility", proposal.visibility.join(", ") || "None offered"],
  ];

  const status = staffStatus[proposal.status];
  const total = proposal.scores ? totalScore(proposal.scores) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-xl font-bold text-gray-900">{proposal.eventName}</h3>
          <p className="text-sm text-gray-500">{proposal.contactEmail}</p>
        </div>
        <span className={`text-xs px-3 py-1 rounded-full ${status.className}`}>
          {status.label}
        </span>
      </div>

      {/* Extraction */}
      <div className="bg-white rounded-xl border p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="font-semibold text-gray-800">
            {extracting ? "Extracting…" : "Extracted fields"}
          </p>
          <span className="text-[10px] text-gray-400">
            {proposal.attachmentName ?? "form only"} · AI extraction (simulated)
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {fields.map(([label, value]) => (
            <div
              key={label}
              className={`rounded-lg bg-green-50 px-3 py-2 ${
                extracting ? "animate-pulse" : ""
              }`}
            >
              <p className="text-[10px] text-gray-500">{label}</p>
              <p className="text-sm text-gray-800">{extracting ? "···" : value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Score */}
      {proposal.scores && total !== null && (
        <div className="bg-white rounded-xl border p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-gray-800">Fit score</p>
            <p className="text-2xl font-bold text-[#00B14F]">
              {total}{" "}
              <span className="text-sm font-medium text-gray-500">{fitLabel(total)}</span>
            </p>
          </div>
          <div className="space-y-2">
            {(Object.keys(scoreLabels) as (keyof Scores)[]).map((key) => (
              <div key={key}>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>
                    {scoreLabels[key]}{" "}
                    <span className="text-gray-400">
                      (weight {Math.round(WEIGHTS[key] * 100)}%)
                    </span>
                  </span>
                  <span>{proposal.scores![key]}</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full">
                  <div
                    className="h-2 bg-[#00B14F] rounded-full"
                    style={{ width: `${proposal.scores![key]}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary */}
      {proposal.scores && (
        <div className="rounded-xl border-2 border-[#00B14F] bg-green-50 p-4">
          <p className="font-semibold text-gray-800 mb-2">Summary · {proposal.eventName}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="bg-white rounded-full px-3 py-1">
              Audience: {proposal.audienceType || "n/a"}
            </span>
            <span className="bg-white rounded-full px-3 py-1">Asks: {proposal.keyAsk}</span>
            <span className="bg-white rounded-full px-3 py-1">
              Gives: {proposal.inReturn}
            </span>
          </div>
        </div>
      )}

     {/* Promo performance */}
      {proposal.promo && (
        <div className="bg-white rounded-xl border p-4">
          <p className="font-semibold text-gray-800 mb-2">Promo performance</p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-[#00B14F]">{proposal.promo.redeemed}</p>
            <p className="text-sm text-gray-500">
              of {proposal.promo.quantity} codes redeemed · code {proposal.promo.code}
            </p>
          </div>
          <div className="h-2 bg-gray-100 rounded-full mt-2">
            <div
              className="h-2 bg-[#00B14F] rounded-full"
              style={{
                width: `${(proposal.promo.redeemed / proposal.promo.quantity) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button
          disabled={extracting}
          onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "approved" })}
          className="flex-1 py-2 rounded-lg bg-[#00B14F] text-white font-semibold disabled:bg-gray-300"
        >
          Approve
        </button>
        <button
          disabled={extracting}
          onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" })}
          className="flex-1 py-2 rounded-lg border border-blue-400 text-blue-600 font-semibold disabled:opacity-40"
        >
          Negotiate
        </button>
        <button
          disabled={extracting}
          onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "rejected" })}
          className="flex-1 py-2 rounded-lg border text-gray-600 font-semibold disabled:opacity-40"
        >
          Reject
        </button>
      </div>
      <ChatThread proposalId={proposal.id} as="staff" />
    </div>
  );
}