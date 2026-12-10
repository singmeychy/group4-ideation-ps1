import type { Agreement, Proposal } from "../types/proposal";
import { formatDates, formatDay } from "../lib/dates";
import Icon from "./Icon";
import { Badge } from "./ui";

/** The signed / unsigned agreement as a document, for either side to read. */
export default function AgreementView({
  proposal,
  agreement,
}: {
  proposal: Proposal;
  agreement: Agreement;
}) {
  return (
    <article className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-4">
            Partnership agreement
          </p>
          <h3 className="mt-1 text-lg font-bold leading-tight text-ink">{proposal.eventName}</h3>
          <p className="mt-0.5 text-[12px] text-ink-3">
            {formatDates(proposal.date, proposal.endDate)} · {proposal.location}
          </p>
        </div>
        <SignedBadge agreement={agreement} />
      </header>

      <div className="mt-4 space-y-4">
        {agreement.sections.map((s) => (
          <section key={s.id}>
            <h4 className="text-[13px] font-bold text-ink">{s.title}</h4>
            <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{s.body}</p>
          </section>
        ))}
      </div>

      {agreement.signedAt && (
        <footer className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-brand-line bg-brand-soft px-4 py-3">
          <Icon name="pen" size={16} className="shrink-0 text-brand-dark" />
          <p className="text-[12.5px] text-ink-2">
            Signed by <span className="font-semibold text-ink">{agreement.signedBy}</span> on{" "}
            {formatDay(agreement.signedAt)} for the Partner. Countersigned by the Grab Partnership
            Team.
          </p>
        </footer>
      )}
    </article>
  );
}

export function SignedBadge({ agreement }: { agreement: Agreement }) {
  if (agreement.signedAt) {
    return (
      <Badge tone="brand" icon="check">
        Signed · {formatDay(agreement.signedAt)}
      </Badge>
    );
  }
  if (agreement.sentAt) return <Badge tone="warn">Awaiting signature</Badge>;
  return <Badge tone="muted">Draft</Badge>;
}
