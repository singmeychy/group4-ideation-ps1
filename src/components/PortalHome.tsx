import { useProposals } from "../context/proposalStore";
import { organizerProgress, organizerStatus } from "../lib/status";
import type { Proposal } from "../types/proposal";
import Icon, { type IconName } from "./Icon";
import { Button, SectionTitle } from "./ui";
import { formatDates } from "../lib/dates";
import { cn } from "../lib/cn";

interface Props {
  onNew: () => void;
  onOpenProposal: (id: string) => void;
  /** Opens the full list — the home screen only shows the top few. */
  onSeeAll: () => void;
}

/** What an offer can include: promo codes, plus support in kind. No cash. */
const offers: { icon: IconName; title: string }[] = [
  { icon: "ticket", title: "Ride promo codes for your guests" },
  { icon: "tag", title: "Percent off, $ off or free rides" },
  { icon: "car", title: "Rides to and from your venue" },
  { icon: "location", title: "Branded pickup and drop-off" },
];

/**
 * The mini app's front page: who you are, the one action worth taking, then
 * what is already moving. Anything that needs the organizer comes first —
 * on a phone the top of the screen is the only space you can count on.
 */
export default function PortalHome({ onNew, onOpenProposal, onSeeAll }: Props) {
  const { proposals } = useProposals();
  const mine = proposals.filter((p) => p.isMine);
  const todo = mine.filter((p) => organizerProgress(p.status).action);
  const others = mine.filter((p) => !organizerProgress(p.status).action);
  const shown = [...todo, ...others].slice(0, 3);

  return (
    <div className="min-w-0 space-y-5 pb-2">
      {/* The one thing this app is for. */}
      <section className="relative overflow-hidden rounded-2xl bg-brand p-5 text-white">
        <span
          aria-hidden
          className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/[0.07]"
        />
        <span
          aria-hidden
          className="absolute -bottom-16 -right-2 h-28 w-28 rounded-full bg-white/[0.05]"
        />
        <div className="relative">
          <p className="text-[19px] font-semibold leading-snug @md:text-[22px]">
            Partner with Grab
            <br />
            for your event
          </p>
          <p className="mt-2 max-w-[22rem] text-[13px] leading-relaxed text-white/85">
            Propose, get an offer and sign — all in one place.
          </p>
          <Button variant="onBrand" icon="clipboard" onClick={onNew} className="mt-4">
            Start a proposal
          </Button>
        </div>
      </section>

      {shown.length > 0 && (
        <section>
          <SectionTitle
            hint={
              mine.length > shown.length ? (
                <button
                  onClick={onSeeAll}
                  className="font-medium text-brand-dark hover:underline"
                >
                  See all {mine.length}
                </button>
              ) : undefined
            }
          >
            My proposals
          </SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {shown.map((p) => (
              <ProposalRow key={p.id} proposal={p} onOpen={() => onOpenProposal(p.id)} />
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionTitle>What Grab can offer</SectionTitle>
        <div className="grid grid-cols-2 gap-2.5 @3xl:grid-cols-4">
          {offers.map((s) => (
            <div
              key={s.title}
              className="rounded-2xl border border-line bg-surface p-3.5"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand-dark">
                <Icon name={s.icon} size={17} />
              </span>
              <p className="mt-2.5 text-[12.5px] font-medium leading-snug text-ink">
                {s.title}
              </p>
            </div>
          ))}
        </div>
      </section>

   
    </div>
  );
}

/**
 * One proposal, read in a glance: what it is, when, and the single line that
 * says whether the organizer has to do something about it.
 */
function ProposalRow({ proposal: p, onOpen }: { proposal: Proposal; onOpen: () => void }) {
  const progress = organizerProgress(p.status);
  const status = organizerStatus[p.status];

  return (
    <button
      onClick={onOpen}
      aria-label={`Open ${p.eventName}`}
      className="flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-canvas"
    >
      <span
        className={cn(
          "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
          progress.action ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand-dark"
        )}
      >
        <Icon name={progress.action ? "bell" : "calendar"} size={17} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-ink">{p.eventName}</span>
        <span
          className={cn(
            "mt-0.5 block truncate text-[12px]",
            progress.action ? "font-medium text-warn" : "text-ink-3"
          )}
        >
          {progress.action ? progress.caption : `${status.label} · ${formatDates(p.date, p.endDate)}`}
        </span>
      </span>

      <Icon name="arrow-right" size={16} className="shrink-0 text-ink-4" />
    </button>
  );
}
