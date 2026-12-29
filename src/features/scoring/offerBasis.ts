import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useProposals } from "@/store/proposalStore";
import { setOfferGuestsApi } from "@/features/proposals/proposalsApi";
import type { OfferTerms, Proposal, PromoScheme } from "@/types/proposal";
import {
  cashForecastOf,
  forecastFor,
  loadForecast,
  noCashReason,
  noForecastReason,
  ratesFor,
  savedForecast,
  termsFromForecast,
  useForecast,
  type CashForecastOk,
  type ForecastOk,
  type ForecastState,
} from "@/features/scoring/forecast";
import { inReview } from "@/shared/domain/status";
import { counterAsks, type CounterAsk } from "@/shared/domain/partner";
import {
  askedCodes,
  maxCodes,
  withCashAsk,
  suggestedCash,
  pickedAsks,
  cashOf,
  cashOnly,
  totalFromParts,
} from "@/shared/domain/scheme";

/** A forecast and the guest count it is for. */
export interface Sizing {
  guests: number;
  state: ForecastState;
}

/**
 * The forecast each review is being done on, by proposal. A figure someone is
 * deciding on must not move under them, so a newer one waits until they take it.
 */
const held = new Map<string, Sizing>();
const listeners = new Set<() => void>();
function hold(id: string, sizing: Sizing) {
  held.set(id, sizing);
  listeners.forEach((l) => l());
}
export function clearHeldForecasts() {
  held.clear();
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const sizedOn = (p: Proposal, guests: number): Proposal =>
  guests === p.audienceSize ? p : { ...p, audienceSize: guests };

/** The offer a forecast suggests, cash included. */
function startFrom(original: Proposal, { guests, state }: Sizing): OfferTerms {
  const p = sizedOn(original, guests);
  return withCashAsk(
    p,
    termsFromForecast(p, state),
    suggestedCash(p, cashForecastOf(state)?.amount ?? null)
  );
}

/** The total suggested when it is this discount that is offered. */
function suggestedFor(original: Proposal, { guests, state }: Sizing, discountId: string): number {
  const p = sizedOn(original, guests);
  const f = forecastFor(state, discountId);
  const base = { ...termsFromForecast(p, state), value: f?.status === "ok" ? Math.round(f.budget) : 0 };
  return withCashAsk(p, base, suggestedCash(p, cashForecastOf(state)?.amount ?? null)).value;
}

/** Everything a reviewer of this offer would see change, as shown on the screen. */
function figures(original: Proposal, sizing: Sizing, discountId: string | undefined): string {
  const start = startFrom(original, sizing);
  const id = discountId ?? start.scheme.discountId;
  const f = forecastFor(sizing.state, id);
  return JSON.stringify([
    sizing.guests,
    id,
    suggestedFor(original, sizing, id),
    f?.status === "ok"
      ? [f.suggested_codes, f.use_rate.toFixed(3), f.avg_discount.toFixed(2)]
      : f?.status,
    Math.round(cashForecastOf(sizing.state)?.amount ?? -1),
  ]);
}

/**
 * An offer moved from one forecast to another. Suggested cash and codes are
 * suggested again; what staff typed stays, at its new cost. `resize` takes the
 * new number of codes either way, for a new guest count.
 */
export function carryOver(
  original: Proposal,
  terms: OfferTerms,
  from: Sizing,
  to: Sizing,
  resize = false
): OfferTerms {
  const p = sizedOn(original, to.guests);
  const codes = askedCodes(original);
  const s = terms.scheme;
  const fair = cashForecastOf(to.state)?.amount;
  const before = suggestedCash(sizedOn(original, from.guests), cashForecastOf(from.state)?.amount ?? null);
  const cash =
    fair !== undefined && pickedAsks(p.keyAsk).cash && cashOf(s) === before
      ? suggestedCash(p, fair)
      : cashOf(s);
  const now = {
    ...terms,
    value: terms.value - cashOf(s) + cash,
    scheme: { ...s, cash: cash || undefined },
  };
  const f = forecastFor(to.state, s.discountId);
  // No forecast for this discount: what staff typed stays as it is.
  if (f?.status !== "ok") return now;
  const scheme = { ...now.scheme, useRate: f.use_rate, avgDiscount: f.avg_discount };
  if (cashOnly(scheme)) return { ...now, scheme };
  const old = forecastFor(from.state, s.discountId);
  const most = (guests: number, n: number) =>
    codes ?? Math.min(n, maxCodes(sizedOn(original, guests), s.perUser));
  if (!resize && !(old?.status === "ok" && s.codes === most(from.guests, old.suggested_codes)))
    return totalFromParts({ ...now, scheme });
  return {
    ...now,
    value: Math.round(f.budget) + cash,
    scheme: { ...scheme, codes: most(to.guests, f.suggested_codes) },
  };
}

export interface OfferBasis {
  /** The guest count everything below is worked out for. */
  guests: number;
  /** Works it all out for another count, and gives the offer re-sized to it. */
  changeGuests: (guests: number, terms: () => OfferTerms) => Promise<OfferTerms>;
  /** Back to the proposal's own count and the offer that goes with it. */
  reset: () => Promise<OfferTerms>;
  loading: boolean;
  /** The recommended offer to start from. */
  terms: OfferTerms;
  asks: CounterAsk[];
  /** The forecast for one discount, when there is one. */
  forecast: (discountId: string) => ForecastOk | null;
  /** Why there is none. */
  reason: (discountId: string) => string | null;
  /** Use rate and code cost for a discount. Null leaves them as they are. */
  rates: ((discountId: string) => Pick<PromoScheme, "useRate" | "avgDiscount">) | null;
  /** The cash to offer, from what similar events got. */
  cash: CashForecastOk | null;
  /** Why there is no cash forecast. */
  cashReason: string | null;
  /** The total to start from with this discount: the suggested cash, and the codes. */
  suggested: (discountId: string) => number;
  /** How many past events it rests on. */
  basedOn: (discountId: string) => number;
  retry: () => void;
  /** A newer forecast that would change these figures, until the reviewer takes it. */
  update: ForecastUpdate | null;
}

export interface ForecastUpdate {
  guests: number;
  /** The suggested total before and after. */
  was: number;
  now: number;
  /** Takes it. An offer already set comes back moved to it. */
  take: (offer: OfferTerms | undefined) => OfferTerms | undefined;
}

/**
 * What an offer is sized on: the forecast from the most similar past events.
 * Once sent, that is the forecast kept with the offer.
 *
 * `review` is for the screens an offer is decided on. There a change to the
 * forecast waits in `update`; without it the newest one is always shown.
 */
export function useOfferBasis(original: Proposal, review?: { terms?: OfferTerms }): OfferBasis {
  const { dispatch } = useProposals();
  const codes = askedCodes(original);
  const reviewing = inReview(original.status);
  const saved = useMemo<Sizing | null>(() => {
    const kept = !reviewing && original.offer ? savedForecast(original.offer, codes) : null;
    return kept && { guests: original.offer!.forecast!.guests, state: kept };
  }, [original, codes, reviewing]);

  const guests = original.offerGuests ?? original.audienceSize;
  const { state, retry } = useForecast(original.id, guests, codes, !saved);
  const latest = useMemo<Sizing>(() => ({ guests, state }), [guests, state]);

  const holding = reviewing && review !== undefined;
  const kept = useSyncExternalStore(subscribe, () => held.get(original.id));
  const sizing = saved ?? (holding ? kept : undefined) ?? latest;

  // The discount on the table decides which figures matter.
  const discountId = (review?.terms ?? original.offer)?.scheme.discountId;
  const waiting =
    holding &&
    kept !== undefined &&
    state.status === "ready" &&
    kept.state !== state &&
    figures(original, kept, discountId) !== figures(original, latest, discountId);
  useEffect(() => {
    if (holding && state.status === "ready" && kept?.state !== state && !waiting)
      hold(original.id, latest);
  }, [holding, state, kept, waiting, original.id, latest]);

  const changeGuests = useCallback(
    async (count: number, terms: () => OfferTerms) => {
      const next: Sizing = { guests: count, state: await loadForecast(original.id, count, codes) };
      const updated = await setOfferGuestsApi(
        original.id,
        count === original.audienceSize ? null : count
      );
      const moved = carryOver(original, terms(), sizing, next, true);
      // Held first, so one's own change is not announced as someone else's.
      hold(original.id, next);
      dispatch({ type: "receiveProposals", proposals: [updated] });
      return moved;
    },
    [original, codes, sizing, dispatch]
  );

  const reset = useCallback(async () => {
    const own = original.audienceSize;
    const next: Sizing = { guests: own, state: await loadForecast(original.id, own, codes) };
    if (original.offerGuests !== undefined) {
      const updated = await setOfferGuestsApi(original.id, null);
      hold(original.id, next);
      dispatch({ type: "receiveProposals", proposals: [updated] });
    } else hold(original.id, next);
    return startFrom(original, next);
  }, [original, codes, dispatch]);

  return useMemo(() => {
    const cash = cashForecastOf(sizing.state);
    const forecast = (id: string) => {
      const f = forecastFor(sizing.state, id);
      return f?.status === "ok" ? f : null;
    };
    const terms = startFrom(original, sizing);
    const id = discountId ?? terms.scheme.discountId;
    return {
      guests: sizing.guests,
      changeGuests,
      reset,
      retry,
      loading: sizing.state.status === "loading",
      terms,
      asks: counterAsks(sizedOn(original, sizing.guests)),
      forecast,
      reason: (id) => noForecastReason(sizing.state, id),
      rates: (id) => ratesFor(sizing.state, id),
      suggested: (id) => suggestedFor(original, sizing, id),
      basedOn: (id) => forecast(id)?.closest_events.length ?? 0,
      cash,
      cashReason: noCashReason(sizing.state),
      update: waiting
        ? {
            guests: latest.guests,
            was: suggestedFor(original, sizing, id),
            now: suggestedFor(original, latest, discountId ?? startFrom(original, latest).scheme.discountId),
            take: (offer) => {
              const moved = offer && carryOver(original, offer, sizing, latest, sizing.guests !== latest.guests);
              hold(original.id, latest);
              return moved;
            },
          }
        : null,
    };
  }, [original, sizing, latest, waiting, discountId, retry, changeGuests, reset]);
}
