import { useProposals } from "../context/proposalStore";
import { organizerProgress, organizerStatus } from "../lib/status";
import { formatDates } from "../lib/dates";
import Icon, { type IconName } from "./Icon";
import { Badge, Button, Card, SectionTitle } from "./ui";

interface Props {
  onNew: () => void;
  onOpenProposal: (id: string) => void;
}

const steps: { icon: IconName; title: string; text: string }[] = [
  { icon: "upload", title: "Upload your proposal", text: "We fill in the form from your PDF — you check it." },
  { icon: "sparkle", title: "Grab reviews it", text: "The partnership team sends you an offer here." },
  { icon: "handshake", title: "Accept or propose changes", text: "Agree the promo scheme and what you give back." },
  { icon: "pen", title: "Sign online", text: "Sign the agreement here. Grab sends your guests' ride codes." },
];

const lookFor = [
  "Guests likely to ride with Grab — students and young adults",
  "Somewhere guests see Grab: a booth, logo, banner or a post",
  "A fair trade — what Grab gives against what Grab gets back",
  "A partner Grab can work with again next time",
];

/** Grab sponsors more than event companies, and people assume it doesn't. */
const welcome = ["Career fairs", "Conferences", "School events", "KOL events", "Weddings", "Festivals"];

export default function PortalHome({ onNew, onOpenProposal }: Props) {
  const { proposals } = useProposals();
  const mine = proposals.filter((p) => p.isMine);
  const todo = mine.filter((p) => organizerProgress(p.status).action);
  const others = mine.filter((p) => !organizerProgress(p.status).action).slice(0, 3);

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <div className="overflow-hidden rounded-card bg-gradient-to-br from-brand-deep via-brand-dark to-brand p-5 text-white sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
            Grab Event Partner Portal
          </p>
          <p className="mt-1 text-xl font-bold leading-snug sm:text-2xl">
            Partner with Grab for your event
          </p>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed opacity-90">
            Send your proposal here. Grab's partnership team reviews it and offers ride promo codes
            for your guests in return for visibility. Agree the details and sign — all in one place.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="onBrand" icon="clipboard" onClick={onNew}>
              Start a proposal
            </Button>
            <span className="inline-flex items-center gap-1.5 text-[12px] opacity-85">
              <Icon name="globe" size={13} />
              Works in the Grab app and at eventdesk.com
            </span>
          </div>
        </div>

        {todo.length > 0 && (
          <section>
            <SectionTitle hint={`${todo.length}`}>Needs your attention</SectionTitle>
            <div className="space-y-2.5">
              {todo.map((p) => {
                const progress = organizerProgress(p.status);
                return (
                  <button
                    key={p.id}
                    onClick={() => onOpenProposal(p.id)}
                    className="flex w-full items-center gap-3 rounded-card border border-warn-line bg-warn-soft/50 p-3.5 text-left transition-colors hover:border-warn"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface text-warn">
                      <Icon name={p.status === "agreement_sent" ? "pen" : "ticket"} size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-ink">{p.eventName}</span>
                      <span className="block text-[12px] text-ink-2">{progress.caption}</span>
                    </span>
                    <span className="hidden shrink-0 items-center gap-1 text-[12.5px] font-semibold text-brand-dark sm:flex">
                      {p.status === "agreement_sent" ? "Review & sign" : "View offer"}
                      <Icon name="arrow-right" size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section>
            <SectionTitle>Your other proposals</SectionTitle>
            <Card className="divide-y divide-line">
              {others.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onOpenProposal(p.id)}
                  className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-canvas"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{p.eventName}</span>
                    <span className="block text-[11.5px] text-ink-3">{formatDates(p.date, p.endDate)}</span>
                  </span>
                  <Badge tone={organizerStatus[p.status].tone}>{organizerStatus[p.status].label}</Badge>
                  <Icon name="arrow-right" size={16} className="shrink-0 text-ink-4" />
                </button>
              ))}
            </Card>
          </section>
        )}

        <section>
          <SectionTitle>How it works</SectionTitle>
          <Card className="grid gap-px overflow-hidden bg-line sm:grid-cols-2">
            {steps.map((s, i) => (
              <div key={s.title} className="flex items-start gap-3 bg-surface p-3.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                  <Icon name={s.icon} size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">
                    <span className="tnum mr-1.5 text-ink-4">{i + 1}</span>
                    {s.title}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-ink-3">{s.text}</p>
                </div>
              </div>
            ))}
          </Card>
        </section>
      </div>

      <aside className="min-w-0 space-y-5">
        <section>
          <SectionTitle>Who can apply</SectionTitle>
          <Card className="flex flex-wrap gap-1.5 p-3.5">
            {welcome.map((item) => (
              <span
                key={item}
                className="rounded-full bg-muted-soft px-2.5 py-1 text-[11.5px] font-medium text-ink-2"
              >
                {item}
              </span>
            ))}
          </Card>
        </section>

        <section>
          <SectionTitle>What Grab looks for</SectionTitle>
          <Card className="space-y-2 p-3.5">
            {lookFor.map((item) => (
              <p key={item} className="flex gap-2 text-[12.5px] leading-snug text-ink-2">
                <Icon name="check" size={14} className="mt-px shrink-0 text-brand" />
                {item}
              </p>
            ))}
          </Card>
        </section>

        <Card className="flex items-start gap-2.5 p-3.5 text-[12px] text-ink-3">
          <Icon name="info" size={15} className="mt-px shrink-0 text-ink-4" />
          <p>
            This portal is run by EventDesk for Grab. Grab sends promo codes from its own systems once
            your agreement is signed — the portal never creates codes.
          </p>
        </Card>
      </aside>
    </div>
  );
}
