import type { ProposalStatus } from "../types/proposal";

export const staffStatus: Record<ProposalStatus, { label: string; className: string }> = {
  new: { label: "New", className: "bg-yellow-100 text-yellow-700" },
  negotiating: { label: "Negotiating", className: "bg-blue-100 text-blue-700" },
  approved: { label: "Approved", className: "bg-green-100 text-green-700" },
  rejected: { label: "Rejected", className: "bg-gray-200 text-gray-600" },
};

export const organizerStatus: Record<ProposalStatus, { label: string; className: string }> = {
  new: { label: "Under review", className: "bg-yellow-100 text-yellow-700" },
  negotiating: { label: "In discussion", className: "bg-blue-100 text-blue-700" },
  approved: { label: "Approved", className: "bg-green-100 text-green-700" },
  rejected: { label: "Not selected", className: "bg-gray-100 text-gray-600" },
};