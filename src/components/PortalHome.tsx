import { useProposals } from "../context/proposalStore";
import { organizerProgress, organizerStatus } from "../lib/status";
import Icon, { type IconName } from "./Icon";
import { Badge, Button, Card, SectionTitle } from "./ui";

interface Props {
  onNew: () => void;
  onOpenProposal: (id: string) => void;
}

/** What an offer can include: promo codes, plus support in kind. No cash. */
const offers: { icon: IconName; title: string }[] = [
  { icon: "ticket", title: "Ride promo codes for your guests" },
  { icon: "tag", title: "Percent off, $ off or free rides" },
  { icon: "car", title: "Rides to and from your venue" },
  { icon: "location", title: "Branded pickup and drop-off point" },
];

export default function PortalHome({ onNew, onOpenProposal }: Props) {
  const { proposals } = useProposals();
  const mine = proposals.filter((p) => p.isMine);
  const todo = mine.filter((p) => organizerProgress(p.status).action);
  const others = mine.filter((p) => !organizerProgress(p.status).action).slice(0, 3);

  return (
    <div className="min-w-0">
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

        {(todo.length > 0 || others.length > 0) && (
          <section>
            <SectionTitle>My proposals</SectionTitle>
            <Card className="overflow-hidden">
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_16px] gap-3 border-b border-line bg-canvas px-4 py-1.5 text-[11px] font-medium text-ink-4">
                <span>Event</span>
                <span>Status</span>
              </div>
              <div className="divide-y divide-line">
                {[...todo, ...others].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onOpenProposal(p.id)}
                    className="grid w-full grid-cols-[minmax(0,2fr)_minmax(0,1fr)_16px] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas"
                  >
                    <span className="truncate text-[14px] font-medium text-ink">{p.eventName}</span>
                    {organizerProgress(p.status).action ? (
                      <span className="text-[13px] font-medium text-brand-dark">
                        {p.status === "agreement_sent" ? "Review & sign" : "View offer"}
                      </span>
                    ) : (
                      <span>
                        <Badge tone={organizerStatus[p.status].tone}>{organizerStatus[p.status].label}</Badge>
                      </span>
                    )}
                    <Icon name="arrow-right" size={16} className="text-ink-4" />
                  </button>
                ))}
              </div>
            </Card>
          </section>
        )}

        <section>
          <SectionTitle>What Grab can offer</SectionTitle>
          <Card className="grid gap-px overflow-hidden bg-line sm:grid-cols-2">
            {offers.map((s) => (
              <div key={s.title} className="flex items-start gap-3 bg-surface p-3.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                  <Icon name={s.icon} size={16} />
                </span>
                <p className="min-w-0 self-center text-[13px] font-medium text-ink">{s.title}</p>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </div>
  );
}
