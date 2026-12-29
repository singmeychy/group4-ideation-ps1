import { useState } from "react";
import type { ReactNode } from "react";
import { useProposals } from "@/store/proposalStore";
import { isOffline } from "@/shared/api/api";
import type { Proposal } from "@/types/proposal";
import { formatDates, formatDay } from "@/shared/format/dates";
import { organizerProgress, organizerStatus, reachedAt } from "@/shared/domain/status";
import { guestLabel, organizerDisplay, proposalRef } from "@/shared/domain/partner";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { Badge, Button, Card, Collapsible, SectionTitle } from "@/shared/ui/ui";
import { inputClass } from "@/shared/ui/styles";
import OfferSummary from "@/features/offers/OfferSummary";
import AgreementView, { SignedBadge } from "@/features/agreements/AgreementView";
import { Timeline } from "@/features/proposals/ProposalTrack";
import { cn } from "@/shared/ui/cn";

interface Props {
  proposalId: string;
  onOpenChat: () => void;
}

/**
 * One proposal, from the organizer's side: where it stands, and — when Grab
 * is waiting on them — the offer to accept or counter, or the agreement to
 * sign. Grab's internal approval never appears; it reads "Grab is finalising".
 */
export default function OrganizerProposal({ proposalId, onOpenChat }: Props) {
  const { proposals } = useProposals();
  const p = proposals.find((x) => x.id === proposalId);
  if (!p) return null;

  const s = organizerStatus[p.status];
  const progress = organizerProgress(p.status);

  const facts: { label: string; value: string }[] = [
    { label: "When", value: formatDates(p.date, p.endDate) },
    { label: "Where", value: p.location },
    { label: "Audience", value: `${guestLabel(p.audienceSize)} · ${p.audienceType}` },
    { label: "Reference", value: proposalRef(p.id) },
  ];

  return (
    /*
     * Two things are going on here, and on a wide screen they stop taking
     * turns: what the proposal IS — the name, the facts, where it has got to
     * — settles into a rail that stays put, while the column beside it holds
     * the only thing that changes, which is whatever the organizer can do
     * about it now. Stacked, as on a phone, the rail is simply the header.
     */
    <div className="@4xl:grid @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:items-start @4xl:gap-5">
      <Card className="p-4 @md:p-5 @4xl:col-start-2 @4xl:row-start-1 @4xl:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3 @4xl:flex-col @4xl:gap-2">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold leading-tight text-ink">{p.eventName}</h2>
            <p className="mt-1 text-[13px] text-ink-3 @4xl:hidden">
              {formatDates(p.date, p.endDate)} · {p.location} · {proposalRef(p.id)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {p.agreement?.signedAt && <SignedBadge agreement={p.agreement} />}
            {!p.agreement?.signedAt && <Badge tone={s.tone}>{s.label}</Badge>}
          </div>
        </div>

        <Timeline progress={progress} />

        {/* The facts only earn their own lines once there is a rail to put
            them in; above that they stay the one line under the title. */}
        <dl className="mt-4 hidden border-t border-line pt-3 @4xl:block">
          {facts.map((f) => (
            <div key={f.label} className="flex gap-3 py-1.5 text-[12.5px]">
              <dt className="w-[4.5rem] shrink-0 text-ink-4">{f.label}</dt>
              <dd className="min-w-0 flex-1 text-ink-2">{f.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-3 hidden @4xl:block">
          <Button block variant="secondary" size="sm" icon="chat" onClick={onOpenChat}>
            Message Grab
          </Button>
        </div>
      </Card>

      <div className="mt-5 min-w-0 space-y-5 @4xl:col-start-1 @4xl:row-start-1 @4xl:mt-0">
        <StagePanel proposal={p} onOpenChat={onOpenChat} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- StagePanel */

function StagePanel({ proposal: p, onOpenChat }: { proposal: Proposal; onOpenChat: () => void }) {
  switch (p.status) {
    case "offer_sent":
      return <OfferPanel proposal={p} onOpenChat={onOpenChat} />;
    case "agreement_sent":
      return <SignPanel proposal={p} />;
    case "signed":
      return (
        <>
          <Note icon="check-circle" tone="brand">
            Signed {p.agreement?.signedAt ? formatDay(p.agreement.signedAt) : ""} — you're
            partners.{" "}
            {!!p.offer?.scheme.codes && "Grab will send the ride codes for your guests before the event."}
          </Note>
          {p.agreement && <AgreementView proposal={p} agreement={p.agreement} />}
        </>
      );
    case "offer_accepted":
    case "pending_approval":
    case "approved":
      return (
        <>
          <Note icon="clock" tone="info">
            You accepted Grab's offer{" "}
            {reachedAt(p, "offer_accepted") ? `on ${formatDay(reachedAt(p, "offer_accepted")!)}` : ""}.
            Grab is finalising it — your agreement will appear here to sign.
          </Note>
          {p.offer && (
            <Card className="p-4">
              <SectionTitle>The offer you accepted</SectionTitle>
              <OfferSummary proposal={p} terms={p.offer} audience="organizer" />
            </Card>
          )}
        </>
      );
    case "organizer_countered":
      return (
        <Note icon="chat" tone="info">
          You proposed changes
          {p.counter ? ` on ${formatDay(p.counter.at)}` : ""}
          {p.counter?.changes.length ? `: ${p.counter.changes.join(", ").toLowerCase()}` : ""}. Grab
          is looking at them and will send a revised offer here.
        </Note>
      );
    case "declined":
      return (
        <Note icon="info" tone="muted">
          Declined. You can submit another event any time.
        </Note>
      );
    default:
      return (
        <Note icon="sparkle" tone="info">
          Grab is reviewing your proposal. You'll get an offer here — usually within a few days.
        </Note>
      );
  }
}

function Note({
  icon,
  tone,
  children,
}: {
  icon: IconName;
  tone: "brand" | "info" | "muted";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-card border p-3.5",
        tone === "brand" && "border-brand-line bg-brand-soft",
        tone === "info" && "border-info-line bg-info-soft",
        tone === "muted" && "border-line bg-surface"
      )}
    >
      <Icon
        name={icon}
        size={16}
        className={cn(
          "mt-px shrink-0",
          tone === "brand" ? "text-brand-dark" : tone === "info" ? "text-info" : "text-ink-4"
        )}
      />
      <p className="text-[13px] leading-snug text-ink-2">{children}</p>
    </div>
  );
}

/* --------------------------------------------------------------- OfferPanel */

const CHANGE_OPTIONS = [
  "More codes",
  "Bigger discount",
  "Longer validity",
  "Fewer things in return",
  "Different booth spot",
  "Add cash sponsorship",
];

function OfferPanel({ proposal: p, onOpenChat }: { proposal: Proposal; onOpenChat: () => void }) {
  const { acceptOffer, counterOffer } = useProposals();
  const [proposing, setProposing] = useState(false);
  const [changes, setChanges] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const offer = p.offer;
  if (!offer) return null;

  const toggle = (c: string) =>
    setChanges((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));

  async function handleAccept() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await acceptOffer(p.id);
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

  async function handleCounter() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await counterOffer(p.id, changes, message.trim());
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
    <Card className="p-4 @md:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-warn-soft text-warn">
          <Icon name="ticket" size={18} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-medium text-ink">Grab's offer</h3>
          <p className="text-[12px] text-ink-3">
            {offer.round > 1 ? `Revised offer (round ${offer.round})` : "Received"} ·{" "}
            {formatDay(offer.sentAt)}
          </p>
        </div>
      </div>

      <OfferSummary proposal={p} terms={offer} audience="organizer" />

      <div className="mt-3">
        <Collapsible title="Grab's message" icon="chat">
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{offer.message}</p>
        </Collapsible>
      </div>

      {proposing ? (
        <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5">
          <p className="text-[13px] font-medium text-ink">What would you like to change?</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CHANGE_OPTIONS.map((c) => {
              const on = changes.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(c)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[13px] transition-colors",
                    on
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-ink-2 hover:border-ink-4"
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <label className="mt-3 block">
            <span className="text-[12px] font-medium text-ink-2">Message to Grab</span>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. We expect 1,500 guests now — could we have 500 codes?"
              className={cn(inputClass, "mt-1.5 resize-none")}
            />
          </label>
          {error && (
            <p role="alert" className="mt-2.5 flex items-center gap-1.5 text-[12px] text-warn">
              <Icon name="info" size={12} className="shrink-0" />
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              icon="send"
              disabled={saving || (changes.length === 0 && !message.trim())}
              onClick={() => void handleCounter()}
            >
              {saving ? "Sending…" : "Send changes"}
            </Button>
            <Button variant="ghost" disabled={saving} onClick={() => setProposing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="mt-3 flex items-center gap-1.5 text-[12px] text-warn">
              <Icon name="info" size={12} className="shrink-0" />
              {error}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button icon="check" disabled={saving} onClick={() => void handleAccept()}>
              {saving ? "Accepting…" : "Accept offer"}
            </Button>
            <Button variant="secondary" icon="pen" disabled={saving} onClick={() => setProposing(true)}>
              Propose changes
            </Button>
            <Button variant="ghost" icon="chat" onClick={onOpenChat}>
              Message Grab
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------- SignPanel */

function SignPanel({ proposal: p }: { proposal: Proposal }) {
  const { signAgreement } = useProposals();
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  if (!p.agreement) return null;
  const ready = name.trim().length >= 3 && agree && !saving;

  async function handleSign() {
    if (!ready) return;
    setSaving(true);
    setError("");
    try {
      await signAgreement(p.id, name);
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
    <>
      <Note icon="pen" tone="info">
        Your agreement is ready. Read it, then sign at the bottom.
      </Note>
      <AgreementView proposal={p} agreement={p.agreement} />
      <Card className="p-4 @md:p-5">
        <h3 className="text-[14px] font-medium text-ink">Sign the agreement</h3>
        <label className="mt-3 block">
          <span className="text-[12px] font-medium text-ink-2">Your full name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className={cn(inputClass, "mt-1.5 font-serif text-[16px] italic")}
          />
        </label>
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] text-ink-2">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand)]"
          />
          I have read this agreement and sign it on behalf of {organizerDisplay(p.contactEmail)}.
        </label>
        {error && (
          <p role="alert" className="mt-3 flex items-center gap-1.5 text-[12px] text-warn">
            <Icon name="info" size={12} className="shrink-0" />
            {error}
          </p>
        )}
        <Button
          className="mt-4"
          icon="pen"
          disabled={!ready}
          onClick={() => void handleSign()}
        >
          {saving ? "Signing…" : "Sign agreement"}
        </Button>
      </Card>
    </>
  );
}

