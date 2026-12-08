import { SCORE_LABELS, WEIGHTS } from "../lib/score";
import type { ReviewTrack, Scores } from "../types/proposal";
import { TRACKS } from "../lib/partner";
import Icon from "./Icon";
import { Badge, Card, Meter, SectionTitle } from "./ui";

const what: Record<keyof Scores, string> = {
  audienceFit:
    "How closely the guests match Grab's riders. Gen Z — students and young professionals — score highest because they stay with Grab the longest.",
  ridePotential:
    "How likely guests are to need a ride there and back, from the kind of event and how many are coming.",
  visibility:
    "Where guests will actually see Grab: a booth (and where it stands), logo, banner, stickers, a stage mention, a social post.",
  mutualBenefit:
    "The trade itself — the promo codes Grab puts in, weighed against the reach and visibility that come back.",
  longTerm:
    "Whether Grab can lock this in: how often the partner runs events, and whether the next one is likely.",
};

const sources: Record<keyof Scores, string> = {
  audienceFit: "Event kind + who's attending",
  ridePotential: "Event kind + guest count",
  visibility: "Visibility offered + booth location",
  mutualBenefit: "Codes requested vs reach offered",
  longTerm: "How often they run events",
};

const bands = [
  { range: "80 – 100", label: "Strong fit", tone: "brand" as const, action: "Approve" },
  { range: "65 – 79", label: "Good fit", tone: "info" as const, action: "Negotiate the details" },
  { range: "0 – 64", label: "Needs review", tone: "muted" as const, action: "Decline or ask for more" },
];

/** A read-only explanation of how the fit score is produced. */
export default function StaffScoring() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Scoring model</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Every proposal is read automatically and scored on five criteria. The
          reviewer still makes the call.
        </p>
      </div>

      <section>
        <SectionTitle hint="Weights total 100%">Criteria</SectionTitle>
        <Card className="divide-y divide-line">
          {(Object.keys(SCORE_LABELS) as (keyof Scores)[]).map((key) => (
            <div key={key} className="p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13px] font-semibold text-ink">
                  {SCORE_LABELS[key]}
                </p>
                <p className="tnum shrink-0 text-[12px] font-semibold text-brand-dark">
                  {Math.round(WEIGHTS[key] * 100)}%
                </p>
              </div>
              <Meter className="mt-2" value={WEIGHTS[key] * 100 * 3} />
              <p className="mt-2 text-[12px] leading-snug text-ink-3">{what[key]}</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-4">
                <Icon name="clipboard" size={11} />
                From: {sources[key]}
              </p>
            </div>
          ))}
        </Card>
      </section>

      <section>
        <SectionTitle>What the total means</SectionTitle>
        <Card className="divide-y divide-line">
          {bands.map((b) => (
            <div key={b.label} className="flex items-center gap-3 p-3.5">
              <p className="tnum w-20 shrink-0 text-[12.5px] font-semibold text-ink">
                {b.range}
              </p>
              <Badge tone={b.tone}>{b.label}</Badge>
              <p className="ml-auto flex items-center gap-1.5 text-[12px] text-ink-3">
                <Icon name="arrow-right" size={13} />
                {b.action}
              </p>
            </div>
          ))}
        </Card>
      </section>

      <section>
        <SectionTitle hint="Keeps small wins out of the slow lane">
          Review tracks
        </SectionTitle>
        <Card className="divide-y divide-line">
          {(Object.keys(TRACKS) as ReviewTrack[]).map((key) => {
            const t = TRACKS[key];
            return (
              <div key={key} className="flex items-start gap-3 p-3.5">
                <Badge tone={t.tone}>{t.label}</Badge>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-ink">{t.sla}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-ink-3">{t.note}</p>
                </div>
              </div>
            );
          })}
        </Card>
        <p className="mt-2 text-[11.5px] leading-snug text-ink-4">
          A proposal is routed by the size of the ask: under 150 codes and 600
          guests clears the same day, 500+ codes or 2,000+ guests needs sign-off.
        </p>
      </section>

      <p className="flex items-start gap-2 rounded-card border border-brand-line bg-brand-soft p-3.5 text-[12px] leading-snug text-ink-2">
        <Icon name="sparkle" size={14} className="mt-px shrink-0 text-brand-dark" />
        In this prototype the extraction and scoring are simulated locally — see
        <code className="mx-1 rounded bg-white px-1 py-px text-[11px]">lib/score.ts</code>
        for the exact model.
      </p>
    </div>
  );
}
