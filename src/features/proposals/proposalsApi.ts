import { api } from "@/shared/api/api";
import type { Role } from "@/features/auth/roles";
import type { Proposal } from "@/types/proposal";

/** What the form collects; the API fills in the rest. */
export type NewProposal = Omit<
  Proposal,
  "id" | "attachment" | "status" | "history" | "submittedAt" | "isMine"
>;

/** The API has no route that serves the deck yet, so there is no link to show. */
const withoutDeckLink = (p: Proposal): Proposal => ({
  ...p,
  attachment: { name: p.attachment.name, size: p.attachment.size },
});

/** The whole queue for staff, their own proposals for an organizer. */
export async function fetchProposals(role: Role): Promise<Proposal[]> {
  const rows = await api<Proposal[]>(role === "staff" ? "/proposals" : "/proposals/mine");
  return rows.map(withoutDeckLink);
}

/** Uploads the deck, then submits the proposal that claims it. */
export async function submitProposal(input: NewProposal, deck: File): Promise<Proposal> {
  const form = new FormData();
  form.append("file", deck);
  const upload = await api<{ id: string }>("/proposals/uploads", { method: "POST", body: form });
  const saved = await api<Proposal>("/proposals", {
    method: "POST",
    body: { ...input, uploadId: upload.id },
  });
  return withoutDeckLink(saved);
}
