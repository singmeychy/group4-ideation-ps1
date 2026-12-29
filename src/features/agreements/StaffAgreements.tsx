import { useState } from "react";
import { useProposals } from "@/store/proposalStore";
import { ApiError, isOffline } from "@/shared/api/api";
import type { Proposal, ReportRow } from "@/types/proposal";
import { staffStatus } from "@/shared/domain/status";
import { eventOver, formatDay } from "@/shared/format/dates";
import AgreementView, { SignedBadge } from "@/features/agreements/AgreementView";
import FileLink from "@/shared/ui/FileLink";
import Icon from "@/shared/ui/Icon";
import { Badge, Button, Card, EmptyState, SectionTitle } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";

const ORDER: Proposal["status"][] = ["approved", "agreement_sent", "signed"];

/**
 * Agreements, drafted by the AI from one standard template once an offer is
 * approved. Staff edit, mark it reviewed, then send it; the organizer signs
 * in the portal. After the event, staff upload Grab's redemption report.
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
  const { uploadAgreement, sendAgreement } = useProposals();
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const agreement = p.agreement!;
  const editable = p.status === "approved";
  const file = agreement.file;
  const canSend = (!!file || agreement.sections.length > 0) && !sending && !uploading;

  async function handleFile(f: File) {
    setUploading(true);
    setError("");
    try {
      await uploadAgreement(p.id, f);
    } catch (err) {
      setError(
        isOffline(err) || !(err instanceof Error)
          ? "Could not reach the server. The agreement was not uploaded."
          : err.message
      );
    } finally {
      setUploading(false);
    }
  }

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
                {uploading ? "Uploading…" : file ? file.name : "Upload a custom agreement PDF (optional)"}
              </span>
              <span className="mt-1 inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-medium text-white">
                {file ? "Change file" : "Browse"}
              </span>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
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
              <FileLink
                url={file.url}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-brand px-3 text-[13px] font-medium text-white transition-colors hover:bg-brand-dark"
              >
                <Icon name="external" size={15} />
                Open
              </FileLink>
            )}
          </Card>
          {p.status === "signed" && !!p.offer?.scheme.codes && <ReportCard proposal={p} />}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- ReportCard */

/**
 * What the codes really did, read from Grab's redemption report. Every code
 * type in it becomes a past event the next forecasts learn from.
 */
function ReportCard({ proposal: p }: { proposal: Proposal }) {
  const { uploadReport } = useProposals();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A report that names another event, until someone says it is the right one. */
  const [doubt, setDoubt] = useState<File | null>(null);
  const report = p.results?.report;

  if (!eventOver(p.date, p.endDate)) {
    return (
      <Card className="p-3.5 text-[13px] text-ink-3">
        <p className="flex items-center gap-1.5">
          <Icon name="calendar" size={14} className="shrink-0 text-ink-4" />
          The redemption report can be uploaded after the event.
        </p>
      </Card>
    );
  }

  async function upload(file: File, anyway = false) {
    setError(null);
    setDoubt(null);
    if (!/\.pdf$/i.test(file.name)) return setError("The report has to be a PDF.");
    setReading(true);
    try {
      await uploadReport(p.id, file, anyway);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      if (err instanceof ApiError && err.code === "OTHER_EVENT") setDoubt(file);
    } finally {
      setReading(false);
    }
  }

  const picker = (
    <input
      type="file"
      accept=".pdf"
      className="hidden"
      disabled={reading}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void upload(f);
        e.target.value = "";
      }}
    />
  );

  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Icon name="chart" size={15} className="shrink-0 text-ink-4" />
        <h4 className="text-[13px] font-medium text-ink">Redemption report</h4>
        {report && (
          <span className="ml-auto text-[11px] text-ink-4">
            Saved {formatDay(p.results!.enteredAt)}
          </span>
        )}
      </div>

      {report ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Icon name="file" size={15} className="shrink-0 text-ink-4" />
            <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{report.name}</span>
            {report.url && (
              <FileLink url={report.url} className={SMALL_BUTTON}>
                <Icon name="external" size={15} />
                Open
              </FileLink>
            )}
            <label className={cn(SMALL_BUTTON, "cursor-pointer", reading && "opacity-60")}>
              <Icon name="upload" size={15} />
              {reading ? "Reading the report…" : "Replace"}
              {picker}
            </label>
          </div>
          <ReportTable proposal={p} rows={report.rows} />
        </>
      ) : (
        <label
          className={cn(
            "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line px-4 py-8 text-center transition-colors",
            !reading && "cursor-pointer hover:border-brand-line hover:bg-brand-soft/40"
          )}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-surface text-brand shadow-soft">
            <Icon name="upload" size={22} />
          </span>
          <span className="text-[14px] font-medium text-ink">
            {reading ? "Reading the report…" : "Upload the redemption report PDF"}
          </span>
          {!reading && (
            <span className="mt-1 inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-medium text-white">
              Browse
            </span>
          )}
          {picker}
        </label>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
        >
          <Icon name="info" size={14} className="shrink-0" />
          <span className="min-w-0 flex-1">{error} Nothing was saved.</span>
          {doubt && (
            <Button size="sm" variant="ghost" onClick={() => void upload(doubt, true)}>
              Use it anyway
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

const SMALL_BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink-4";

const dollars = (n: number, digits = 0) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

function ReportTable({ proposal: p, rows }: { proposal: Proposal; rows: ReportRow[] }) {
  const scheme = p.offer?.scheme;
  /** What the offer was expected to cost, for the one code type it was for. */
  const forecast = (r: ReportRow) =>
    scheme && r.discountId === scheme.discountId && scheme.useRate > 0 && scheme.avgDiscount
      ? dollars(scheme.codes * scheme.useRate * scheme.avgDiscount)
      : "Not forecast";
  const unused = rows.filter((r) => !r.discountId || r.claimed === 0);

  return (
    <>
      <div className="mt-3 overflow-x-auto">
        <table className="tnum w-full min-w-[34rem] text-right text-[13px] text-ink">
          <thead>
            <tr className="border-b border-line text-[11.5px] text-ink-3">
              {["Code type", "Claimed", "Use rate", "Avg discount", "Forecast cost", "Actual cost"].map(
                (h) => (
                  <th key={h} className="py-2 pl-3 font-medium first:pl-0 first:text-left">
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="py-2.5 text-left">{r.label}</td>
                <td className="py-2.5 pl-3">
                  {r.claimed.toLocaleString()} of {r.issued.toLocaleString()}
                </td>
                <td className="py-2.5 pl-3">{Math.round((r.claimed / r.issued) * 100)}%</td>
                <td className="py-2.5 pl-3">
                  {r.claimed > 0 ? dollars(r.cost / r.claimed, 2) : "—"}
                </td>
                <td className="py-2.5 pl-3 text-ink-3">{forecast(r)}</td>
                <td className="py-2.5 pl-3 font-medium">{dollars(r.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {p.results?.newUsers !== undefined && (
        <p className="mt-2 text-[12.5px] text-ink-2">
          New riders: <span className="tnum">{p.results.newUsers.toLocaleString()}</span>
        </p>
      )}
      {unused.length > 0 && (
        <p className="mt-2 text-[12.5px] text-ink-2">
          Not used in forecasts: {unused.map((r) => r.label).join("; ")}
        </p>
      )}
    </>
  );
}
