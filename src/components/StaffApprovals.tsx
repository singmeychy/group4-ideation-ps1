import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { draftAgreement } from "../lib/agreement";
import { schemeCost } from "../lib/scheme";
import { discountById, usd } from "../lib/promo";
import { formatDates, formatDay } from "../lib/dates";
import { reachedAt, staffStatus } from "../lib/status";
import { askById, organizerDisplay, proposalRef } from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, EmptyState, SectionTitle } from "./ui";
import { inputClass } from "../lib/styles";
import { cn } from "../lib/cn";

/**
 * Internal sign-off. An offer the organizer accepted waits here for the
 * partnership team's approval. The organizer never sees this step — to them
 * it reads "Grab is finalising".
 */
export default function StaffApprovals({
  onOpenProposal,
  onOpenAgreement,
}: {
  onOpenProposal: (id: string) => void;
  onOpenAgreement: (id: string) => void;
}) {
  const { proposals } = useProposals();
  const [just, setJust] = useState<{ id: string; name: string; approved: boolean } | null>(null);

  const waiting = proposals
    .filter((p) => p.status === "pending_approval" || p.status === "offer_accepted")
    .sort((a, b) => (reachedAt(a, "pending_approval") ?? 0) - (reachedAt(b, "pending_approval") ?? 0));
  const recent = proposals
    .filter((p) => p.status === "approved" || p.status === "agreement_sent")
    .sort((a, b) => (reachedAt(b, "approved") ?? 0) - (reachedAt(a, "approved") ?? 0));

  const totalValue = waiting.reduce((n, p) => n + (p.offer?.value ?? 0), 0);
  const totalCost = waiting.reduce((n, p) => n + (p.offer ? schemeCost(p.offer.scheme) : 0), 0);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">Approvals</h2>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3">
          <Icon name="shield" size={13} className="text-ink-4" />
          Internal only. Accepted offers wait here for sign-off — the organizer sees “Grab is
          finalising”.
        </p>
      </div>

      {just && (
        <div className="animate-rise flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface px-3.5 py-2.5 shadow-soft">
          <Icon name={just.approved ? "check-circle" : "arrow-left"} size={16} className="shrink-0 text-ink-3" />
          <p className="min-w-0 flex-1 text-[12.5px] text-ink-2">
            <span className="font-semibold">{just.name}</span>{" "}
            {just.approved
              ? "approved — the AI drafted the agreement from the standard template."
              : "sent back to review."}
          </p>
          {just.approved && (
            <Button size="sm" variant="secondary" icon="file" onClick={() => onOpenAgreement(just.id)}>
              Review agreement
            </Button>
          )}
          <button
            onClick={() => setJust(null)}
            aria-label="Dismiss"
            className="shrink-0 rounded-full p-1 text-ink-4 hover:bg-muted-soft"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      <section>
        <SectionTitle
          hint={
            waiting.length
              ? `${waiting.length} waiting · ${usd(totalValue)} value · ${usd(totalCost)} expected cost`
              : undefined
          }
        >
          Waiting for sign-off
        </SectionTitle>
        {waiting.length === 0 ? (
          <Card>
            <EmptyState icon="shield" title="Nothing to approve">
              When an organizer accepts an offer, it lands here for internal sign-off.
            </EmptyState>
          </Card>
        ) : (
          <div className="space-y-3">
            {waiting.map((p) => (
              <ApprovalCard
                key={p.id}
                proposal={p}
                onOpen={() => onOpenProposal(p.id)}
                onDone={(approved) => setJust({ id: p.id, name: p.eventName, approved })}
              />
            ))}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section>
          <SectionTitle hint={`${recent.length}`}>Approved recently</SectionTitle>
          <Card className="divide-y divide-line">
            {recent.map((p) => (
              <button
                key={p.id}
                onClick={() => onOpenAgreement(p.id)}
                className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-canvas"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-ink">{p.eventName}</span>
                  <span className="block truncate text-[11.5px] text-ink-3">
                    {reachedAt(p, "approved") ? `Approved ${formatDay(reachedAt(p, "approved")!)} · ` : ""}
                    {usd(p.offer?.value ?? 0)}
                  </span>
                </span>
                <Badge tone={staffStatus[p.status].tone}>{staffStatus[p.status].label}</Badge>
                <Icon name="arrow-right" size={16} className="shrink-0 text-ink-4" />
              </button>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

function ApprovalCard({
  proposal: p,
  onOpen,
  onDone,
}: {
  proposal: Proposal;
  onOpen: () => void;
  onDone: (approved: boolean) => void;
}) {
  const { dispatch } = useProposals();
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState("");
  const offer = p.offer;
  if (!offer) return null;

  const s = offer.scheme;
  const d = discountById(s.discountId);
  const cost = schemeCost(s);
  const accepted = reachedAt(p, "offer_accepted") ?? reachedAt(p, "pending_approval");

  function approve() {
    dispatch({ type: "approve", id: p.id, agreement: draftAgreement(p, offer!) });
    onDone(true);
  }

  function sendBack() {
    dispatch({ type: "sendBack", id: p.id, note: note.trim() });
    onDone(false);
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <button onClick={onOpen} className="text-left text-[14px] font-semibold text-ink hover:underline">
            {p.eventName}
          </button>
          <p className="truncate text-[11.5px] text-ink-3">
            {organizerDisplay(p.contactEmail)} · {formatDates(p.date, p.endDate)} ·{" "}
            {p.audienceSize.toLocaleString()} guests · {proposalRef(p.id)}
          </p>
        </div>
        <span className="text-[11.5px] text-ink-4">
          Accepted {accepted ? formatDay(accepted) : ""} · round {offer.round}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Figure label="Value" value={usd(offer.value)} />
        <Figure label="Expected cost" value={usd(cost)} />
        <Figure label="Codes" value={s.codes.toLocaleString()} />
        <Figure label="Expected use" value={`${Math.round(s.useRate * 100)}%`} />
      </div>

      <div className="mt-3 grid gap-2 text-[12.5px] md:grid-cols-2">
        <p className="flex items-start gap-1.5 text-ink-2">
          <Icon name="ticket" size={13} className="mt-0.5 shrink-0 text-ink-4" />
          <span>
            {d.label}, {s.perUser === 1 ? "one per user" : `${s.perUser} per user`} · valid{" "}
            {formatDates(s.validFrom, s.validTo)} · {s.rideArea}
          </span>
        </p>
        <p className="flex items-start gap-1.5 text-ink-2">
          <Icon name="handshake" size={13} className="mt-0.5 shrink-0 text-ink-4" />
          <span>
            Asks back:{" "}
            {offer.asks.map((id) => askById(id)?.label).filter(Boolean).join(", ") || "none"}
          </span>
        </p>
      </div>

      {sendingBack ? (
        <div className="mt-3 rounded-xl border border-line bg-canvas p-3">
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-ink-4">
            Why it goes back (internal)
            <textarea
              autoFocus
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Cost is above this month's budget — try 30% off."
              className={cn(inputClass, "mt-1 resize-none normal-case tracking-normal")}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" icon="arrow-left" onClick={sendBack}>
              Send back to review
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSendingBack(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" icon="check" onClick={approve}>
            Approve
          </Button>
          <Button size="sm" variant="secondary" icon="arrow-left" onClick={() => setSendingBack(true)}>
            Send back
          </Button>
          <Button size="sm" variant="ghost" icon="clipboard" onClick={onOpen}>
            Open proposal
          </Button>
        </div>
      )}
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-canvas px-3 py-2">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-4">{label}</p>
      <p className="tnum mt-0.5 text-[15px] font-bold text-ink">{value}</p>
    </div>
  );
}
