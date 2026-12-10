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
  type ScoringConfig,
} from "../lib/scoring";
import type { Scores } from "../types/proposal";
import { TRACKS } from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, SectionTitle } from "./ui";
import { cn } from "../lib/cn";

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

/**
 * The scoring model, and the controls to change it. Weights, verdict bands
 * and lane thresholds are policy the partnership team owns, so they are
 * edited here rather than shipped as constants nobody can reach.
 */
export default function StaffScoring() {
  const { scoring, proposals, dispatch } = useProposals();
  const [draft, setDraft] = useState<ScoringConfig>(scoring);
  const [percents, setPercents] = useState(() => weightPercents(scoring));

  const total = percentTotal(percents);
  const errors = scoringErrors(draft, percents);
  const dirty =
    !sameScoring(draft, scoring) ||
    WEIGHT_KEYS.some((k) => percents[k] !== Math.round(scoring.weights[k] * 100));
  // Changing the model re-ranks the queue, so say how much is affected.
  const affected = proposals.filter((p) => p.scores).length;

  function set<K extends keyof ScoringConfig>(key: K, value: ScoringConfig[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function save() {
    if (errors.length) return;
    dispatch({ type: "setScoring", scoring: withPercents(draft, percents) });
  }

  function reset(to: ScoringConfig) {
    setDraft(to);
    setPercents(weightPercents(to));
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">Scoring model</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Set what each criterion counts for, where the verdict bands fall, and
          which asks go in which review lane. The reviewer still makes the call.
        </p>
      </div>

      {/* Criteria weights */}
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
        <Card className="divide-y divide-line">
          {WEIGHT_KEYS.map((key) => (
            <div key={key} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-ink">
                  {SCORE_LABELS[key]}
                </p>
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

              {/* Dragging is the faster way to balance five numbers. */}
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={percents[key]}
                onChange={(e) =>
                  setPercents((w) => ({ ...w, [key]: Number(e.target.value) }))
                }
                aria-label={`${SCORE_LABELS[key]} weight`}
                className="mt-2.5 w-full accent-[var(--color-brand)]"
              />

              <p className="mt-1.5 text-[12px] leading-snug text-ink-3">{what[key]}</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-4">
                <Icon name="clipboard" size={11} />
                From: {sources[key]}
              </p>
            </div>
          ))}
        </Card>
      </section>

      {/* Verdict bands */}
      <section>
        <SectionTitle hint="What the total recommends">Verdict bands</SectionTitle>
        <Card className="divide-y divide-line">
          <BandRow
            tone="brand"
            label="Strong fit"
            action="Approve"
            from={draft.strongFit}
            to={100}
            onChange={(v) => set("strongFit", v)}
          />
          <BandRow
            tone="info"
            label="Good fit"
            action="Negotiate the details"
            from={draft.goodFit}
            to={draft.strongFit - 1}
            onChange={(v) => set("goodFit", v)}
          />
          <div className="flex items-center gap-3 p-3.5">
            <span className="tnum w-[88px] shrink-0 text-[12.5px] font-semibold text-ink">
              0 – {Math.max(0, draft.goodFit - 1)}
            </span>
            <Badge tone="danger">Needs review</Badge>
            <p className="ml-auto flex items-center gap-1.5 text-[12px] text-ink-3">
              <Icon name="arrow-right" size={13} />
              Decline or ask for more
            </p>
          </div>
        </Card>
      </section>

      {/* Review lanes */}
      <section>
        <SectionTitle hint="Keeps small wins out of the slow lane">
          Review tracks
        </SectionTitle>
        <Card className="divide-y divide-line">
          <div className="flex flex-wrap items-center gap-3 p-3.5">
            <Badge tone={TRACKS.fast.tone}>{TRACKS.fast.label}</Badge>
            <p className="text-[12px] text-ink-3">Up to</p>
            <NumberField
              value={draft.fastMaxCodes}
              onChange={(v) => set("fastMaxCodes", v)}
              suffix="codes"
            />
            <p className="text-[12px] text-ink-3">and</p>
            <NumberField
              value={draft.fastMaxAudience}
              onChange={(v) => set("fastMaxAudience", v)}
              suffix="guests"
            />
            <p className="ml-auto text-[12px] font-semibold text-ink-2">
              {TRACKS.fast.sla}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 p-3.5">
            <Badge tone={TRACKS.strategic.tone}>{TRACKS.strategic.label}</Badge>
            <p className="text-[12px] text-ink-3">From</p>
            <NumberField
              value={draft.strategicMinCodes}
              onChange={(v) => set("strategicMinCodes", v)}
              suffix="codes"
            />
            <p className="text-[12px] text-ink-3">or</p>
            <NumberField
              value={draft.strategicMinAudience}
              onChange={(v) => set("strategicMinAudience", v)}
              suffix="guests"
            />
            <p className="ml-auto text-[12px] font-semibold text-ink-2">
              {TRACKS.strategic.sla}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 p-3.5">
            <Badge tone={TRACKS.standard.tone}>{TRACKS.standard.label}</Badge>
            <p className="text-[12px] text-ink-3">Everything in between</p>
            <p className="ml-auto text-[12px] font-semibold text-ink-2">
              {TRACKS.standard.sla}
            </p>
          </div>
        </Card>
      </section>

      {/* Saving re-ranks the whole queue, so it is deliberate. */}
      <Card className="sticky bottom-0 flex flex-wrap items-center gap-3 p-3.5">
        <div className="min-w-0 flex-1">
          {errors.length > 0 ? (
            <ul className="space-y-0.5">
              {errors.map((e) => (
                <li key={e} className="flex items-start gap-1.5 text-[12px] text-danger">
                  <Icon name="x" size={13} className="mt-px shrink-0" />
                  {e}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12px] text-ink-3">
              {dirty
                ? `Saving re-scores ${affected} proposal${affected === 1 ? "" : "s"} already in the queue.`
                : "The model is up to date."}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {dirty && (
            <Button size="sm" variant="secondary" onClick={() => reset(scoring)}>
              Discard
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            icon="sparkle"
            disabled={sameScoring(draft, DEFAULT_SCORING) && !dirty}
            onClick={() => reset(DEFAULT_SCORING)}
          >
            Restore defaults
          </Button>
          <Button
            size="sm"
            icon="check"
            disabled={!dirty || errors.length > 0}
            onClick={save}
          >
            Save model
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------- BandRow */

function BandRow({
  tone,
  label,
  action,
  from,
  to,
  onChange,
}: {
  tone: "brand" | "info";
  label: string;
  action: string;
  from: number;
  to: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 p-3.5">
      <div className="flex shrink-0 items-center gap-1.5">
        <NumberField value={from} onChange={onChange} width="w-16" />
        <span className="tnum text-[12.5px] text-ink-3">– {to}</span>
      </div>
      <Badge tone={tone}>{label}</Badge>
      <p className="ml-auto flex items-center gap-1.5 text-[12px] text-ink-3">
        <Icon name="arrow-right" size={13} />
        {action}
      </p>
    </div>
  );
}

/* -------------------------------------------------------- NumberField */

function NumberField({
  value,
  onChange,
  suffix,
  width = "w-20",
}: {
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  width?: string;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className={cn(
          "tnum h-9 rounded-lg border border-line bg-surface px-2 text-right text-[13px] font-semibold text-ink outline-none transition-colors focus:border-brand",
          width
        )}
      />
      {suffix && <span className="text-[12px] text-ink-3">{suffix}</span>}
    </span>
  );
}
