import { useProposals } from "../context/proposalStore";
import { organizerStatus } from "../lib/status";
import Icon, { type IconName } from "./Icon";
import { Button, Card, ScreenHeader, SectionTitle } from "./ui";

interface Props {
  /** Leaves the mini app and returns to the Grab super-app home. */
  onExit: () => void;
  onSubmit: () => void;
  onTrack: () => void;
}

const steps: { icon: IconName; title: string; text: string }[] = [
  { icon: "clipboard", title: "Answer 3 short steps", text: "Mostly tapping — about a minute" },
  { icon: "sparkle", title: "Grab reviews", text: "Small events often hear back the same day" },
  { icon: "ticket", title: "Claim codes here", text: "Your promo code appears in this app" },
];

const lookFor = [
  "Guests likely to ride with Grab — students and young adults",
  "Somewhere guests see Grab: a booth, logo, banner or a post",
  "A fair trade — what Grab gives against what Grab gets back",
  "A partner Grab can work with again next time",
];

/** Grab sponsors more than event companies, and people assume it doesn't. */
const welcome = ["Career fairs", "Campus events", "Festivals", "KOL events", "Weddings", "Shop openings"];

export default function PartnershipHome({ onExit, onSubmit, onTrack }: Props) {
  const { proposals } = useProposals();
  const mine = proposals.filter((p) => p.isMine);
  const latest = mine[0];

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader title="Partnership" subtitle="Grab for events" onBack={onExit} />

      <div className="flex-1 space-y-5 px-4 py-4">
        <div className="overflow-hidden rounded-card bg-gradient-to-br from-brand-deep via-brand-dark to-brand p-4 text-white">
          <p className="text-[17px] font-bold leading-snug">
            Partner with Grab for your event
          </p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed opacity-90">
            Give your guests promo codes for the ride there, and put Grab in front of
            your audience. You don't need to be an event company.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["Promo codes", "Free to apply", "No minimum size"].map((chip) => (
              <span
                key={chip}
                className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium"
              >
                {chip}
              </span>
            ))}
          </div>
          <Button
            block
            className="mt-3.5"
            variant="onBrand"
            icon="clipboard"
            onClick={onSubmit}
          >
            Submit a proposal
          </Button>
        </div>

        {/* A peek at the latest application, with the Track tab one tap away */}
        {latest && (
          <button
            onClick={onTrack}
            className="flex w-full items-center gap-3 rounded-card border border-line bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-brand-line"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-dark">
              <Icon name="clock" size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-ink">
                {latest.eventName}
              </span>
              <span className="block text-[11.5px] text-ink-3">
                {organizerStatus[latest.status].label}
                {mine.length > 1 && ` · ${mine.length - 1} more`}
              </span>
            </span>
            <Icon name="arrow-right" size={17} className="shrink-0 text-ink-4" />
          </button>
        )}

        <section>
          <SectionTitle hint="Any size">Who can apply</SectionTitle>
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
          <SectionTitle>How it works</SectionTitle>
          <Card className="divide-y divide-line">
            {steps.map((s, i) => (
              <div key={s.title} className="flex items-start gap-3 p-3.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                  <Icon name={s.icon} size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">
                    <span className="tnum mr-1.5 text-ink-4">{i + 1}</span>
                    {s.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-ink-3">{s.text}</p>
                </div>
              </div>
            ))}
          </Card>
        </section>

        <section>
          <SectionTitle>What Grab looks for</SectionTitle>
          <Card className="space-y-2 p-3.5">
            {lookFor.map((item) => (
              <p key={item} className="flex gap-2 text-[12px] leading-snug text-ink-2">
                <Icon name="check" size={14} className="mt-px shrink-0 text-brand" />
                {item}
              </p>
            ))}
          </Card>
        </section>
      </div>
    </div>
  );
}
