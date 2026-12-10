import { useEffect, useState } from "react";
import { dealFromResults, useProposals } from "../context/proposalStore";
import type { AgreementSection, Proposal } from "../types/proposal";
import { staffStatus } from "../lib/status";
import { eventOver, formatDay } from "../lib/dates";
import { dealUseRate } from "../data/pastDeals";
import AgreementView, { SignedBadge } from "./AgreementView";
import Icon from "./Icon";
import { Badge, Button, Card, EmptyState, FieldLabel, SectionTitle } from "./ui";
import { inputClass } from "../lib/styles";
import { cn } from "../lib/cn";

const ORDER: Proposal["status"][] = ["approved", "agreement_sent", "signed"];

/**
 * Agreements, drafted by the AI from one standard template once an offer is
 * approved. Staff edit, mark it reviewed, then send it; the organizer signs
 * in the portal. After the event, staff can record what actually happened.
 */
export default function StaffAgreements({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { proposals } = useProposals();
  const list = proposals
    .filter((p) => p.agreement && ORDER.includes(p.status))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const selected = list.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-medium text-ink">Agreements</h2>
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState icon="file" title="No agreements yet">
            Approve an accepted offer under Approvals and its agreement is drafted here.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
          <div className={cn("min-w-0", selected && "hidden xl:block")}>
            <SectionTitle hint={`${list.length}`}>All agreements</SectionTitle>
            <Card className="divide-y divide-line overflow-hidden">
              {list.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onSelect(p.id)}
                  className={cn(
                    "flex w-full items-center gap-3 p-3.5 text-left transition-colors",
                    p.id === selectedId ? "bg-brand-soft" : "hover:bg-canvas"
                  )}
                >
                  <Icon name="file" size={17} className="shrink-0 text-ink-4" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">
                      {p.eventName}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <SignedBadge agreement={p.agreement!} />
                      <span className="truncate text-[11px] text-ink-4">
                        {staffStatus[p.status].label}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </Card>
          </div>

          <div className="min-w-0">
            {selected ? (
              <AgreementPanel key={selected.id} proposal={selected} onBack={() => onSelect(null)} />
            ) : (
              <Card className="hidden xl:block">
                <EmptyState icon="file" title="Pick an agreement">
                  Drafts that need a review are listed first.
                </EmptyState>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------- AgreementPanel */

function AgreementPanel({ proposal: p, onBack }: { proposal: Proposal; onBack: () => void }) {
  const { dispatch } = useProposals();
  const agreement = p.agreement!;
  const editable = p.status === "approved";

  function edit(id: string, body: string) {
    const sections: AgreementSection[] = agreement.sections.map((s) =>
      s.id === id ? { ...s, body } : s
    );
    dispatch({ type: "editAgreement", id: p.id, sections });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-3 hover:text-ink xl:hidden"
        >
          <Icon name="arrow-left" size={15} />
          All agreements
        </button>
        <Badge tone={staffStatus[p.status].tone}>{staffStatus[p.status].label}</Badge>
      </div>

      {editable ? (
        <>
          <Card className="divide-y divide-line">
            {agreement.sections.map((s) => (
              <div key={s.id} className="p-3.5">
                <p className="mb-1.5 text-[13px] font-medium text-ink">{s.title}</p>
                <textarea
                  value={s.body}
                  onChange={(e) => edit(s.id, e.target.value)}
                  rows={Math.min(10, Math.max(2, s.body.split("\n").length + 1))}
                  className={cn(inputClass, "resize-y text-[13px] leading-relaxed")}
                />
              </div>
            ))}
          </Card>

          <Card className="sticky bottom-0 flex flex-wrap items-center gap-3 p-3.5">
            <p className="min-w-0 flex-1 text-[12px] text-ink-3">
              {agreement.reviewedAt
                ? `Reviewed ${formatDay(agreement.reviewedAt)}`
                : "Not reviewed yet"}
            </p>
            <Button
              size="sm"
              variant="secondary"
              icon="check"
              disabled={!!agreement.reviewedAt}
              onClick={() => dispatch({ type: "markAgreementReviewed", id: p.id })}
            >
              {agreement.reviewedAt ? "Reviewed" : "Mark reviewed"}
            </Button>
            <Button
              size="sm"
              icon="send"
              disabled={!agreement.reviewedAt}
              onClick={() => dispatch({ type: "sendAgreement", id: p.id })}
            >
              Send to organizer
            </Button>
          </Card>
        </>
      ) : (
        <>
          {p.status === "agreement_sent" && (
            <p className="flex items-center gap-1.5 rounded-card border border-line bg-surface px-3.5 py-2.5 text-[13px] text-ink-2">
              <Icon name="clock" size={14} className="shrink-0 text-ink-4" />
              Sent {agreement.sentAt ? formatDay(agreement.sentAt) : ""} — waiting for the organizer
              to sign in the portal.
            </p>
          )}
          <AgreementView proposal={p} agreement={agreement} />
          {p.status === "signed" && <ResultsCard proposal={p} />}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ ResultsCard */

/**
 * What actually happened. Optional and manual: staff type the numbers or
 * "upload" a report. Saved results join the past deals, so the next estimate
 * for a similar event learns from this one.
 */
function ResultsCard({ proposal: p }: { proposal: Proposal }) {
  const { dispatch } = useProposals();
  const over = eventOver(p.date, p.endDate);
  const [attendance, setAttendance] = useState(p.results ? String(p.results.attendance) : "");
  const [codesUsed, setCodesUsed] = useState(p.results ? String(p.results.codesUsed) : "");
  const [newUsers, setNewUsers] = useState(p.results ? String(p.results.newUsers) : "");
  const [reading, setReading] = useState<string | null>(null);

  // A stand-in for reading the organizer's report: it fills plausible
  // numbers so the demo never needs typing.
  useEffect(() => {
    if (!reading) return;
    const t = setTimeout(() => {
      const codes = p.offer?.scheme.codes ?? 200;
      const rate = p.offer?.scheme.useRate ?? 0.5;
      setAttendance(String(Math.round(p.audienceSize * 1.08)));
      setCodesUsed(String(Math.round(codes * rate * 0.94)));
      setNewUsers(String(Math.round(codes * rate * 0.3)));
      setReading(null);
    }, 1200);
    return () => clearTimeout(t);
  }, [reading, p]);

  if (!over) {
    return (
      <Card className="p-3.5 text-[13px] text-ink-3">
        <p className="flex items-center gap-1.5">
          <Icon name="calendar" size={14} className="shrink-0 text-ink-4" />
          Results can be added after the event.
        </p>
      </Card>
    );
  }

  const values = {
    attendance: Number(attendance) || 0,
    codesUsed: Number(codesUsed) || 0,
    newUsers: Number(newUsers) || 0,
  };
  const valid = values.attendance > 0 || values.codesUsed > 0;
  const preview = dealFromResults(p, values);
  const rate = dealUseRate(preview);

  return (
    <Card className="p-4">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Icon name="chart" size={15} className="shrink-0 text-ink-4" />
        <h4 className="text-[13px] font-medium text-ink">Results</h4>
        <span className="rounded-full bg-muted-soft px-2 py-0.5 text-[11px] font-medium text-ink-3">
          Optional
        </span>
        {p.results && (
          <span className="ml-auto text-[11px] text-ink-4">Saved {formatDay(p.results.enteredAt)}</span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Attendance", value: attendance, set: setAttendance },
          { label: "Codes used", value: codesUsed, set: setCodesUsed },
          { label: "New Grab users", value: newUsers, set: setNewUsers },
        ].map((f) => (
          <FieldLabel key={f.label} label={f.label}>
            <input
              inputMode="numeric"
              value={reading ? "" : f.value}
              placeholder={reading ? "Reading…" : "0"}
              disabled={!!reading}
              onChange={(e) => f.set(e.target.value.replace(/[^0-9]/g, ""))}
              className={cn(inputClass, "tnum")}
            />
          </FieldLabel>
        ))}
      </div>

      {valid && rate !== null && (
        <p className="mt-2 text-[12px] text-ink-3">
          {Math.round(rate * 100)}% of {preview.scheme.codes.toLocaleString()} codes used
          {p.offer && ` · the offer expected ${Math.round(p.offer.scheme.useRate * 100)}%`}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          icon="check"
          disabled={!valid || !!reading}
          onClick={() => dispatch({ type: "saveResults", id: p.id, results: values })}
        >
          {p.results ? "Update results" : "Save results"}
        </Button>
        <label
          className={cn(
            "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink-4",
            reading && "pointer-events-none opacity-60"
          )}
        >
          <Icon name="upload" size={15} />
          {reading ? `Reading ${reading}…` : "Upload report"}
          <input
            type="file"
            accept=".pdf,.csv,.xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setReading(f.name);
              e.target.value = "";
            }}
          />
        </label>
      </div>

    </Card>
  );
}
