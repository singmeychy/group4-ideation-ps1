import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { SCORE_LABELS } from "../lib/score";
import {
  DEFAULT_SCORING,
  WEIGHT_KEYS,
  percentTotal,
  sameScoring,
  scoringErrors,
  weightPercents,
  withPercents,
} from "../lib/scoring";
import type { PartnerKind, Scores } from "../types/proposal";
import { PARTNER_KINDS } from "../lib/partner";
import { dealUseRate } from "../data/pastDeals";
import Icon, { type IconName } from "./Icon";
import { Button, Card, Meter, SectionTitle, Stat } from "./ui";
import { cn } from "../lib/cn";

const what: Record<keyof Scores, string> = {
  audienceFit:
    "How closely the guests match Grab's riders. Students and young professionals count most — they stay with Grab the longest.",
  ridePotential:
    "How likely guests are to need a ride there and back, from the kind of event and how many are coming.",
  visibility:
    "Where guests will actually see Grab: a booth (and where it stands), logo, banner, stickers, a stage mention, a social post.",
  mutualBenefit: "What the organizer asks for, weighed against the reach and visibility that come back.",
  longTerm: "Whether Grab can lock this in: how often the partner runs events.",
};

const steps: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "search",
    title: "Find the closest past deals",
    text: "The three most alike on event kind, guest count, audience and visibility. Their value per guest sets the baseline.",
  },
  {
    icon: "chart",
    title: "Adjust for this proposal",
    text: "The five criteria below move the baseline up or down by up to 30%, each with a one-line reason.",
  },
  {
    icon: "wallet",
    title: "Give a range, not a verdict",
    text: "Low / mid / high. The range widens when few past deals are close. Staff set the final value.",
  },
  {
    icon: "ticket",
    title: "Size the promo scheme",
    text: "Codes × expected use rate × average discount ≈ the value. The use rate comes from similar deals that reported results.",
  },
];

/**
 * How the AI estimates value and sizes the scheme, and the criteria weights
 * behind it. The weights are starting values, to be replaced as real results
 * come in.
 */
export default function StaffScoring() {
  const { scoring, proposals, pastDeals, dispatch } = useProposals();
  const [percents, setPercents] = useState(() => weightPercents(scoring));

  const total = percentTotal(percents);
  const errors = scoringErrors(percents);
  const draft = withPercents(percents);
  const dirty = !sameScoring(draft, scoring);
  const affected = proposals.filter((p) => !p.offer).length;

  const reported = pastDeals.filter((d) => d.results);
  const fromPortal = pastDeals.filter((d) => d.fromPortal).length;

  // What the history says about use, by kind — the reason a wedding and a
  // career fair of the same size get very different schemes.
  const byKind = (Object.keys(PARTNER_KINDS) as PartnerKind[])
    .map((kind) => {
      const deals = reported.filter((d) => d.partnerKind === kind);
      const rate = deals.length
        ? deals.reduce((n, d) => n + (dealUseRate(d) ?? 0), 0) / deals.length
        : null;
      return { kind, rate, n: deals.length };
    })
    .filter((r) => r.rate !== null)
    .sort((a, b) => b.rate! - a.rate!);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">Value model</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          How the AI estimates what a proposal merits and sizes the promo scheme. It recommends the
          offer — people make every decision.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon="clipboard" label="Past deals learned from" value={pastDeals.length} note="value per guest" />
        <Stat icon="chart" label="With reported results" value={reported.length} note="teach the use rate" />
        <Stat
          icon="refresh"
          label="Added from this portal"
          value={fromPortal}
          note="results entered on signed deals"
        />
      </div>

      <section>
        <SectionTitle>How the estimate works</SectionTitle>
        <Card className="grid gap-px overflow-hidden bg-line sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.title} className="bg-surface p-4">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand-dark">
                <Icon name={s.icon} size={16} />
              </span>
              <p className="mt-2 text-[13px] font-semibold text-ink">
                <span className="tnum mr-1.5 text-ink-4">{i + 1}</span>
                {s.title}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-ink-3">{s.text}</p>
            </div>
          ))}
        </Card>
      </section>

      <section>
        <SectionTitle hint="share of codes used">Use rate by event kind</SectionTitle>
        <Card className="space-y-2.5 p-4">
          {byKind.map((r) => (
            <div key={r.kind}>
              <div className="mb-1 flex items-baseline justify-between text-[12px]">
                <span className="text-ink-2">
                  {PARTNER_KINDS[r.kind].short}
                  <span className="ml-1.5 text-[11px] text-ink-4">
                    {r.n} deal{r.n === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="tnum font-semibold text-ink">{Math.round(r.rate! * 100)}%</span>
              </div>
              <Meter value={r.rate! * 100} />
            </div>
          ))}
        </Card>
      </section>

      <section>
        <SectionTitle
          hint={
            <span className={cn("tnum font-semibold", total === 100 ? "text-brand-dark" : "text-danger")}>
              {total}% of 100%
            </span>
          }
        >
          Criteria weights
        </SectionTitle>
        <p className="-mt-1 mb-2 text-[12px] text-ink-3">
          Starting weights, replaced as real results come in.
        </p>
        <Card className="divide-y divide-line">
          {WEIGHT_KEYS.map((key) => (
            <div key={key} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-ink">{SCORE_LABELS[key]}</p>
                <div className="flex shrink-0 items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={percents[key]}
                    onChange={(e) =>
                      setPercents((w) => ({
                        ...w,
                        [key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      }))
                    }
                    className="tnum h-9 w-16 rounded-lg border border-line bg-surface px-2 text-right text-[13px] font-semibold text-ink outline-none transition-colors focus:border-brand"
                  />
                  <span className="text-[12px] font-semibold text-ink-3">%</span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={percents[key]}
                onChange={(e) => setPercents((w) => ({ ...w, [key]: Number(e.target.value) }))}
                aria-label={`${SCORE_LABELS[key]} weight`}
                className="mt-2.5 w-full accent-[var(--color-brand)]"
              />
              <p className="mt-1.5 text-[12px] leading-snug text-ink-3">{what[key]}</p>
            </div>
          ))}
        </Card>
      </section>

      <Card className="sticky bottom-0 flex flex-wrap items-center gap-3 p-3.5">
        <div className="min-w-0 flex-1">
          {errors.length > 0 ? (
            <p className="flex items-start gap-1.5 text-[12px] text-danger">
              <Icon name="x" size={13} className="mt-px shrink-0" />
              {errors[0]}
            </p>
          ) : (
            <p className="text-[12px] text-ink-3">
              {dirty
                ? `Saving updates the estimate for ${affected} proposal${affected === 1 ? "" : "s"} without an offer yet. Sent offers keep their value.`
                : "The model is up to date."}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {dirty && (
            <Button size="sm" variant="secondary" onClick={() => setPercents(weightPercents(scoring))}>
              Discard
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            icon="refresh"
            disabled={sameScoring(draft, DEFAULT_SCORING)}
            onClick={() => setPercents(weightPercents(DEFAULT_SCORING))}
          >
            Restore defaults
          </Button>
          <Button
            size="sm"
            icon="check"
            disabled={!dirty || errors.length > 0}
            onClick={() => dispatch({ type: "setScoring", scoring: draft })}
          >
            Save weights
          </Button>
        </div>
      </Card>
    </div>
  );
}
