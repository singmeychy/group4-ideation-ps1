import { useState } from "react";
import { dealFromResults, useProposals } from "@/store/proposalStore";
import { readReportApi } from "@/features/proposals/proposalsApi";
import { isOffline } from "@/shared/api/api";
import type { Proposal } from "@/types/proposal";
import { staffStatus } from "@/shared/domain/status";
import { eventOver, formatDay } from "@/shared/format/dates";
import { dealUseRate } from "@/data/pastDeals";
import AgreementView, { SignedBadge } from "@/features/agreements/AgreementView";
import Icon from "@/shared/ui/Icon";
import { Badge, Button, Card, EmptyState, FieldLabel, SectionTitle } from "@/shared/ui/ui";
import { inputClass } from "@/shared/ui/styles";
import { cn } from "@/shared/ui/cn";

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
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="file" title="No agreements yet">
            Approve an accepted offer under Approvals and its agreement is drafted here.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
          <div className={cn("min-w-0", selected && "hidden xl:block")}>
            <SectionTitle>All agreements</SectionTitle>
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
  const { dispatch, markAgreementReviewed, sendAgreement } = useProposals();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const agreement = p.agreement!;
  const editable = p.status === "approved";
  const file = agreement.file;
  const canSend = (!!file || agreement.sections.length > 0) && !sending;

  async function handleSend() {
    if (!canSend) return;
    setSending(true);
    setError("");
    try {
      await sendAgreement(p.id);
    } catch (err) {
      setError(
        isOffline(err) || !(err instanceof Error)
          ? "Could not reach the server. The agreement was not sent."
          : err.message
      );
    } finally {
      setSending(false);
    }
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
          {!file && agreement.sections.length > 0 && (
            <AgreementView proposal={p} agreement={agreement} />
          )}
          <Card className="p-5">
            <label
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                file ? "border-brand-line bg-brand-soft" : "border-line hover:border-brand-line hover:bg-brand-soft/40"
              )}
            >
              <span className="grid h-12 w-12 place-items-center rounded-full bg-surface text-brand shadow-soft">
                <Icon name={file ? "check-circle" : "upload"} size={22} />
              </span>
              <span className="text-[14px] font-medium text-ink">
                {file ? file.name : "Upload a custom agreement PDF (optional)"}
              </span>
              <span className="mt-1 inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-medium text-white">
                {file ? "Change file" : "Browse"}
              </span>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    dispatch({
                      type: "attachAgreement",
                      id: p.id,
                      file: { name: f.name, size: f.size, url: URL.createObjectURL(f) },
                    });
                    void markAgreementReviewed(p.id).catch(() => undefined);
                  }
                  e.target.value = "";
                }}
              />
            </label>
            {error && (
              <p role="alert" className="mt-3 flex items-center gap-1.5 text-[12px] text-warn">
                <Icon name="info" size={12} className="shrink-0" />
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end">
              <Button
                size="sm"
                icon="send"
                disabled={!canSend}
                onClick={() => void handleSend()}
              >
                {sending ? "Sending…" : "Send to organizer"}
              </Button>
            </div>
          </Card>
        </>
      ) : (
        <>
          <Card className="flex flex-wrap items-center gap-3 p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted-soft text-ink-3">
              <Icon name="file" size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">
                {file?.name ?? `${p.eventName} agreement.pdf`}
              </p>
              <div className="mt-1">
                <SignedBadge agreement={agreement} />
              </div>
            </div>
            {file?.url && (
              <a
                href={file.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-brand px-3 text-[13px] font-medium text-white transition-colors hover:bg-brand-dark"
              >
                <Icon name="external" size={15} />
                Open
              </a>
            )}
          </Card>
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
  const { saveResults } = useProposals();
  const over = eventOver(p.date, p.endDate);
  const [attendance, setAttendance] = useState(p.results ? String(p.results.attendance) : "");
  const [codesUsed, setCodesUsed] = useState(p.results ? String(p.results.codesUsed) : "");
  const [newUsers, setNewUsers] = useState(p.results ? String(p.results.newUsers) : "");
  const [totalDiscountCost, setTotalDiscountCost] = useState<number | undefined>(
    p.results?.totalDiscountCost
  );
  const [reading, setReading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleUploadReport(file: File) {
    setError("");
    setReading(file.name);
    try {
      const report = await readReportApi(p.id, file);
      if (report.totals.claimed !== null) setCodesUsed(String(report.totals.claimed));
      if (report.newRiders !== null) setNewUsers(String(report.newRiders));
      if (report.totals.totalDiscountCost !== null) {
        setTotalDiscountCost(report.totals.totalDiscountCost);
      }
    } catch (err) {
      setError(
        isOffline(err) || !(err instanceof Error)
          ? "Could not reach the server to read the report."
          : err.message
      );
    } finally {
      setReading(null);
    }
  }

  async function handleSave() {
    if (saving || !!reading) return;
    setSaving(true);
    setError("");
    try {
      await saveResults(p.id, {
        ...values,
        ...(totalDiscountCost !== undefined ? { totalDiscountCost } : {}),
      });
    } catch (err) {
      setError(
        isOffline(err) || !(err instanceof Error)
          ? "Could not reach the server. Results were not saved."
          : err.message
      );
    } finally {
      setSaving(false);
    }
  }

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

      {error && (
        <p role="alert" className="mt-2.5 flex items-center gap-1.5 text-[12px] text-warn">
          <Icon name="info" size={12} className="shrink-0" />
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          icon="check"
          disabled={!valid || !!reading || saving}
          onClick={() => void handleSave()}
        >
          {saving ? "Saving…" : p.results ? "Update results" : "Save results"}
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
            accept=".pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadReport(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>

    </Card>
  );
}
