import { useEffect, useRef } from "react";
import { useProposals } from "../context/proposalStore";
import type { Proposal, Scores } from "../types/proposal";
import {
  SCORE_LABELS,
  WEIGHTS,
  estimateScores,
  fitLabel,
  recommendation,
  scoreInsights,
  totalScore,
} from "../lib/score";
import { staffStatus } from "../lib/status";
import {
  CADENCES,
  PARTNER_KINDS,
  TRACKS,
  codeValue,
  counterAsks,
  daysWaiting,
  reviewTrack,
} from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, DataPoint, Meter, ScoreRing, SectionTitle } from "./ui";
import { cn } from "../lib/cn";

export default function ProposalDetail({
  proposal,
  onOpenChat,
  onDecided,
}: {
  proposal: Proposal;
  /** Opens this proposal's thread in the Messages section. */
  onOpenChat: () => void;
  /** Called after approve or decline, so the queue can move on by itself. */
  onDecided?: (status: "approved" | "rejected") => void;
}) {
  const { dispatch, messages } = useProposals();
  const root = useRef<HTMLDivElement>(null);
  const thread = messages.filter((m) => m.proposalId === proposal.id);
  const last = thread[thread.length - 1];

  // A proposal arrives unscored; the pause stands in for Grab reading it.
  const extracting = !proposal.scores;

  useEffect(() => {
    if (!extracting) return;
    const timer = setTimeout(
      () =>
        dispatch({
          type: "setScores",
          id: proposal.id,
          scores: estimateScores(proposal),
        }),
      1800
    );
    return () => clearTimeout(timer);
  }, [extracting, proposal, dispatch]);

  // The component is keyed by id, so this runs once per proposal opened:
  // a reviewer moving to the next one should start at its header.
  useEffect(() => {
    root.current?.closest(".scroll-quiet")?.scrollTo({ top: 0 });
  }, []);

  const status = staffStatus[proposal.status];
  const track = TRACKS[reviewTrack(proposal)];
  const waiting = daysWaiting(proposal);
  const asks = counterAsks(proposal);

  /** Records the decision, then hands the reviewer the next one waiting. */
  function decide(status: "approved" | "rejected") {
    dispatch({ type: "setStatus", id: proposal.id, status });
    onDecided?.(status);
  }

  /** Sends a counter-ask and moves the proposal into negotiation in one tap. */
  function askFor(text: string) {
    dispatch({ type: "sendMessage", proposalId: proposal.id, from: "staff", text });
    if (proposal.status === "new") {
      dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" });
    }
    onOpenChat();
  }

  const total = proposal.scores ? totalScore(proposal.scores) : null;
  const insights = proposal.scores ? scoreInsights(proposal.scores) : [];

  return (
    <div ref={root} className="space-y-4">
      {/* Header + decision. Kept together so the action is never hunted for. */}
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-bold leading-tight text-ink">
              {proposal.eventName}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-ink-3">
              {PARTNER_KINDS[proposal.partnerKind].label} · {proposal.contactEmail}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Badge tone={track.tone} icon="clock">
              {track.label}
            </Badge>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
        </div>

        {/* The lane this proposal belongs in, so cheap wins never queue
            behind the long strategic negotiations. */}
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-3">
          <span className="font-semibold text-ink-2">Target: {track.sla}</span>
          <span className="text-ink-4">·</span>
          <span>{track.note}</span>
          <span className="text-ink-4">·</span>
          <span className={cn(waiting >= 7 && "font-semibold text-warn")}>
            waiting {waiting} day{waiting === 1 ? "" : "s"}
          </span>
        </p>

        {/* On a phone these live in a bar pinned to the bottom instead, so
            they stay in reach through the whole review. */}
        <div className="mt-4 hidden flex-wrap gap-2 sm:flex">
          <Button size="sm" disabled={extracting} icon="check" onClick={() => decide("approved")}>
            Approve
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={extracting}
            icon="chat"
            onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" })}
          >
            Negotiate
          </Button>
          <Button size="sm" variant="danger" disabled={extracting} icon="x" onClick={() => decide("rejected")}>
            Decline
          </Button>
        </div>
      </Card>

      {/* The trade, stated plainly: if Grab puts this in, this is what
          comes back. It is the question the team asks first. */}
      <section>
        <SectionTitle hint="In-kind sponsorship">The exchange</SectionTitle>
        <Card className="grid min-w-0 gap-3 p-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-canvas p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-4">
              <Icon name="wallet" size={13} />
              Grab puts in
            </p>
            <p className="tnum mt-1 text-xl font-bold text-ink">
              {proposal.codesNeeded.toLocaleString()} codes
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-3">
              ≈ ${codeValue(proposal.codesNeeded).toLocaleString()} in ride value
            </p>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">{proposal.keyAsk}</p>
          </div>
          <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-dark">
              <Icon name="handshake" size={13} />
              Grab gets back
            </p>
            <p className="tnum mt-1 text-xl font-bold text-ink">
              {proposal.audienceSize.toLocaleString()} guests
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-2">
              {proposal.visibility.length} visibility placement
              {proposal.visibility.length === 1 ? "" : "s"}
              {proposal.boothSpot && ` · booth at ${proposal.boothSpot.toLowerCase()}`}
            </p>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">
              {proposal.inReturn || "Nothing offered yet"}
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-ink-3 sm:col-span-2">
            <Icon name="calendar" size={13} className="shrink-0 text-ink-4" />
            {proposal.cadence === "first"
              ? "Their first event — no track record yet, worth asking about the next one."
              : `Runs events ${CADENCES[
                  proposal.cadence
                ].label.toLowerCase()} — a partner Grab can come back to.`}
          </p>
        </Card>
      </section>

      {/* Fit score */}
      <section>
        <SectionTitle hint="Weighted across 5 criteria">AI fit score</SectionTitle>
        <Card className="p-4">
          {total === null ? (
            <div className="flex items-center gap-3 py-4">
              <div className="h-[92px] w-[92px] shrink-0 animate-pulse rounded-full bg-muted-soft" />
              <div className="flex-1 space-y-2">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
                  <Icon name="sparkle" size={14} className="text-brand" />
                  Scoring the proposal…
                </p>
                <div className="h-3 w-2/3 animate-pulse rounded bg-muted-soft" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-muted-soft" />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <ScoreRing value={total} label="of 100" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-ink">{fitLabel(total)}</p>
                  <p className="mt-0.5 text-[12.5px] font-medium text-brand-dark">
                    {recommendation(total)}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {insights.map((it) => (
                      <li
                        key={it.text}
                        className="flex items-start gap-1.5 text-[12px] text-ink-2"
                      >
                        <Icon
                          name={it.kind === "strength" ? "check" : "x"}
                          size={13}
                          className={cn(
                            "mt-px shrink-0",
                            it.kind === "strength" ? "text-brand" : "text-[#c05b5b]"
                          )}
                        />
                        {it.text}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-line pt-3.5">
                {(Object.keys(SCORE_LABELS) as (keyof Scores)[]).map((key) => (
                  <div key={key}>
                    <div className="mb-1 flex items-baseline justify-between text-[12px]">
                      <span className="text-ink-2">
                        {SCORE_LABELS[key]}
                        <span className="ml-1.5 text-[11px] text-ink-4">
                          {Math.round(WEIGHTS[key] * 100)}% weight
                        </span>
                      </span>
                      <span className="tnum font-semibold text-ink">
                        {proposal.scores![key]}
                      </span>
                    </div>
                    <Meter value={proposal.scores![key]} />
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </section>

      {/* Extracted fields */}
      <section>
        <SectionTitle
          hint={`${proposal.attachmentName ?? "form only"} · AI extraction`}
        >
          {extracting ? "Reading the proposal…" : "Proposal details"}
        </SectionTitle>
        <Card className="grid grid-cols-1 gap-x-5 gap-y-3.5 p-4 sm:grid-cols-2">
          <DataPoint
            icon="calendar"
            label="Date"
            value={proposal.date}
            loading={extracting}
          />
          <DataPoint
            icon="location"
            label="Location"
            value={proposal.location}
            loading={extracting}
          />
          <DataPoint
            icon="users"
            label="Audience"
            value={`${proposal.audienceType || "Not specified"} · ${proposal.audienceSize} guests`}
            loading={extracting}
          />
          <DataPoint
            icon="megaphone"
            label="Visibility offered"
            value={
              proposal.visibility.length
                ? `${proposal.visibility.join(", ")}${
                    proposal.boothSpot ? ` · booth at ${proposal.boothSpot.toLowerCase()}` : ""
                  }`
                : "None offered"
            }
            loading={extracting}
          />
          <DataPoint
            icon="ticket"
            label="Organizer asks for"
            value={proposal.keyAsk}
            loading={extracting}
          />
          <DataPoint
            icon="handshake"
            label="Grab gets in return"
            value={proposal.inReturn}
            loading={extracting}
          />
        </Card>
      </section>

      {/* Promo performance */}
      {proposal.promo && (
        <section>
          <SectionTitle>Promo performance</SectionTitle>
          <Card className="p-4">
            <div className="flex items-baseline gap-2">
              <p className="tnum text-2xl font-bold text-brand-dark">
                {proposal.promo.redeemed}
              </p>
              <p className="text-[12.5px] text-ink-3">
                of {proposal.promo.quantity} codes redeemed · code{" "}
                <span className="font-semibold text-ink">{proposal.promo.code}</span>
              </p>
            </div>
            <Meter
              className="mt-2.5"
              value={(proposal.promo.redeemed / proposal.promo.quantity) * 100}
            />
          </Card>
        </section>
      )}

      {/* What Grab can ask for in return — the gaps, turned into one-tap
          replies so negotiating does not mean writing a fresh email. */}
      {proposal.status !== "rejected" && (
        <section>
          <SectionTitle hint="Sends the message and opens the chat">
            Ask for more
          </SectionTitle>
          <Card className="flex flex-wrap gap-2 p-3.5">
            {asks.map((a) => (
              <button
                key={a.label}
                onClick={() => askFor(a.message)}
                title={a.message}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-[12.5px] font-medium text-ink-2 transition-colors hover:border-brand-line hover:bg-brand-soft hover:text-brand-dark"
              >
                <Icon name="send" size={12} />
                {a.label}
              </button>
            ))}
          </Card>
        </section>
      )}

      <section>
        <SectionTitle hint={thread.length ? `${thread.length} messages` : undefined}>
          Conversation
        </SectionTitle>
        <button
          onClick={onOpenChat}
          className="flex w-full items-center gap-3 rounded-card border border-line bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-brand-line"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-dark">
            <Icon name="chat" size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-ink">
              {thread.length ? "Open in Messages" : "Message the organizer"}
            </span>
            <span className="block truncate text-[11.5px] text-ink-3">
              {last
                ? `${last.from === "staff" ? "You: " : ""}${last.text}`
                : `Start a thread with ${proposal.contactEmail}`}
            </span>
          </span>
          <Icon name="arrow-right" size={17} className="shrink-0 text-ink-4" />
        </button>
      </section>

      {/* Phone: the decision travels with the reviewer. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:hidden">
        <Button
          className="flex-1"
          disabled={extracting}
          icon="check"
          onClick={() => decide("approved")}
        >
          Approve
        </Button>
        <Button
          className="flex-1"
          variant="secondary"
          disabled={extracting}
          icon="chat"
          onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" })}
        >
          Talk
        </Button>
        <Button
          className="flex-1"
          variant="danger"
          disabled={extracting}
          icon="x"
          onClick={() => decide("rejected")}
        >
          Decline
        </Button>
      </div>
    </div>
  );
}