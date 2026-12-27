import { useState } from "react";
import { useProposals } from "@/store/proposalStore";
import type { Proposal } from "@/types/proposal";
import { isOffline } from "@/shared/api/api";
import { reachedAt, staffStatus } from "@/shared/domain/status";
import Icon from "@/shared/ui/Icon";
import { Badge, Button, Card, EmptyState, SectionTitle } from "@/shared/ui/ui";
import { inputClass } from "@/shared/ui/styles";
import { cn } from "@/shared/ui/cn";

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


  return (
    <div className="space-y-4">
      {just && (
        <div className="animate-rise flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface px-3.5 py-2.5 shadow-soft">
          <Icon name={just.approved ? "check-circle" : "arrow-left"} size={16} className="shrink-0 text-ink-3" />
          <p className="min-w-0 flex-1 text-[13px] text-ink-2">
            <span className="font-medium">{just.name}</span>{" "}
            {just.approved
              ? "approved — EventDesk AI drafted the agreement from the standard template."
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
        <SectionTitle>Waiting for sign-off</SectionTitle>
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
                onOpenAgreement={() => onOpenAgreement(p.id)}
                onDone={(approved) => setJust({ id: p.id, name: p.eventName, approved })}
              />
            ))}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section>
          <SectionTitle>Approved recently</SectionTitle>
          <Card className="divide-y divide-line">
            {recent.map((p) => (
              <RecentRow
                key={p.id}
                proposal={p}
                onOpenProposal={() => onOpenProposal(p.id)}
                onOpenAgreement={() => onOpenAgreement(p.id)}
              />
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
  onOpenAgreement,
  onDone,
}: {
  proposal: Proposal;
  onOpen: () => void;
  onOpenAgreement: () => void;
  onDone: (approved: boolean) => void;
}) {
  const { approveOffer, sendBackOffer } = useProposals();
  const [open, setOpen] = useState(false);
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const offer = p.offer;
  if (!offer) return null;

  async function approve() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await approveOffer(p.id);
      onDone(true);
    } catch (err) {
      setError(
        isOffline(err) || !(err instanceof Error)
          ? "Could not reach the server. Try again."
          : err.message
      );
    } finally {
      setSaving(false);
    }
  }

  async function sendBack() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await sendBackOffer(p.id, note.trim());
      onDone(false);
    } catch (err) {
      setError(
        isOffline(err) || !(err instanceof Error)
          ? "Could not reach the server. Try again."
          : err.message
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <EventToggle name={p.eventName} open={open} onToggle={() => setOpen((v) => !v)} />
        {!sendingBack && (
          <div className="flex shrink-0 gap-2">
            <Button size="sm" icon="check" disabled={saving} onClick={() => void approve()}>
              {saving ? "Approving…" : "Approve"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon="arrow-left"
              disabled={saving}
              onClick={() => setSendingBack(true)}
            >
              Send back
            </Button>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2.5 flex items-center gap-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="shrink-0" />
          {error}
        </p>
      )}

      {open && (
        <OpenLinks
          hasAgreement={!!p.agreement}
          onOpenProposal={onOpen}
          onOpenAgreement={onOpenAgreement}
        />
      )}

      {sendingBack && (
        <div className="mt-3 rounded-xl border border-line bg-canvas p-3">
          <label className="block text-[11px] font-medium text-ink-4">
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
            <Button size="sm" icon="arrow-left" disabled={saving} onClick={() => void sendBack()}>
              {saving ? "Sending back…" : "Send back to review"}
            </Button>
            <Button size="sm" variant="ghost" disabled={saving} onClick={() => setSendingBack(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/** The event name; clicking it shows where to go next. */
function EventToggle({ name, open, onToggle }: { name: string; open: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      aria-expanded={open}
      className="flex min-w-0 items-center gap-1 text-left text-[14px] font-medium text-ink hover:underline"
    >
      <span className="truncate">{name}</span>
      <Icon
        name="chevron-down"
        size={14}
        className={cn("shrink-0 text-ink-4 transition-transform", open && "rotate-180")}
      />
    </button>
  );
}

function OpenLinks({
  hasAgreement,
  onOpenProposal,
  onOpenAgreement,
}: {
  hasAgreement: boolean;
  onOpenProposal: () => void;
  onOpenAgreement: () => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" icon="clipboard" onClick={onOpenProposal}>
        Proposal
      </Button>
      <Button
        size="sm"
        variant="secondary"
        icon="file"
        disabled={!hasAgreement}
        title={hasAgreement ? undefined : "Drafted when you approve"}
        onClick={onOpenAgreement}
      >
        Agreement
      </Button>
    </div>
  );
}

function RecentRow({
  proposal: p,
  onOpenProposal,
  onOpenAgreement,
}: {
  proposal: Proposal;
  onOpenProposal: () => void;
  onOpenAgreement: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="p-3.5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <EventToggle name={p.eventName} open={open} onToggle={() => setOpen((v) => !v)} />
        </div>
        <Badge tone={staffStatus[p.status].tone}>{staffStatus[p.status].label}</Badge>
      </div>
      {open && (
        <OpenLinks hasAgreement={!!p.agreement} onOpenProposal={onOpenProposal} onOpenAgreement={onOpenAgreement} />
      )}
    </div>
  );
}
