import { useProposals } from "../context/proposalStore";
import { organizerProgress, organizerStatus } from "../lib/status";
import { formatDates } from "../lib/dates";
import Icon, { type IconName } from "./Icon";
import { Badge, Button, Card, SectionTitle } from "./ui";

interface Props {
  onNew: () => void;
  onOpenProposal: (id: string) => void;
}

const steps: { icon: IconName; title: string }[] = [
  { icon: "upload", title: "Upload your proposal" },
  { icon: "sparkle", title: "Grab reviews it" },
  { icon: "handshake", title: "Accept or propose changes" },
  { icon: "pen", title: "Sign online" },
];

const lookFor = [
  "Students and young adults",
  "A booth, logo, banner or post",
  "A fair trade both ways",
  "Events that repeat",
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
        <div className="overflow-hidden rounded-card bg-brand-deep p-5 text-white sm:p-6">
          <p className="mt-1 text-xl font-medium leading-snug sm:text-2xl">
            Partner with Grab for your event
          </p>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed opacity-90">
            Propose, get an offer and sign in one place
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="onBrand" icon="clipboard" onClick={onNew}>
              Start a proposal
            </Button>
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
                      <span className="block truncate text-[14px] font-medium text-ink">{p.eventName}</span>
                      <span className="block text-[12px] text-ink-2">{progress.caption}</span>
                    </span>
                    <span className="hidden shrink-0 items-center gap-1 text-[13px] font-medium text-brand-dark sm:flex">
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
                    <span className="block truncate text-[13px] font-medium text-ink">{p.eventName}</span>
                    <span className="block text-[12px] text-ink-3">{formatDates(p.date, p.endDate)}</span>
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
                  <p className="text-[13px] font-medium text-ink">
                    <span className="tnum mr-1.5 text-ink-4">{i + 1}</span>
                    {s.title}
                  </p>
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
                className="rounded-full bg-muted-soft px-2.5 py-1 text-[12px] font-medium text-ink-2"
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
              <p key={item} className="flex gap-2 text-[13px] leading-snug text-ink-2">
                <Icon name="check" size={14} className="mt-px shrink-0 text-brand" />
                {item}
              </p>
            ))}
          </Card>
        </section>
      </aside>
    </div>
  );
}
