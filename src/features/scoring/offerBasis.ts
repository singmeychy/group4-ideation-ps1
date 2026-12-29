import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { OfferTerms, Proposal, PromoScheme } from "@/types/proposal";
import {
  cashForecastOf,
  forecastFor,
  loadForecast,
  noCashReason,
  noForecastReason,
  ratesFor,
  termsFromForecast,
  useForecast,
  type CashForecastOk,
  type ForecastOk,
  type ForecastState,
} from "@/features/scoring/forecast";
import { counterAsks, type CounterAsk } from "@/shared/domain/partner";
import {
  askedCodes,
  maxCodes,
  withCashAsk,
  suggestedCash,
  pickedAsks,
  cashOf,
  cashOnly,
} from "@/shared/domain/scheme";

/**
 * Guest counts staff entered, by proposal. Organizers often give only a
 * range, so staff can size the offer on their own number. Kept while the
 * console is open; the proposal itself is not changed.
 */
const guestCounts = new Map<string, number>();
const listeners = new Set<() => void>();

function setGuestCount(id: string, guests: number | null) {
  if (guests === null) guestCounts.delete(id);
  else guestCounts.set(id, guests);
  listeners.forEach((l) => l());
}
export function clearGuestCounts() {
  guestCounts.clear();
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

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
}

/** What an offer is sized on: the forecast from the most similar past events. */
export function useOfferBasis(original: Proposal): OfferBasis {
  const entered = useSyncExternalStore(subscribe, () => guestCounts.get(original.id));
  const proposal = useMemo(
    () => (entered ? { ...original, audienceSize: entered } : original),
    [original, entered]
  );
  const codes = askedCodes(original);
  const { state, retry } = useForecast(proposal.id, entered, codes);

  const changeGuests = useCallback(
    async (guests: number, terms: () => OfferTerms) => {
      const p = { ...original, audienceSize: guests };
      const own = guests === original.audienceSize;
      const next: ForecastState = {
        status: "ready",
        ...(await loadForecast(p.id, own ? undefined : guests, codes)),
      };
      const old = terms();
      const fair = cashForecastOf(next)?.amount;
      // Another count can mean other similar events, so suggested cash is worked
      // out again. An amount staff typed stays.
      const suggested = suggestedCash(p, cashForecastOf(state)?.amount ?? null);
      const cash =
        fair !== undefined && pickedAsks(p.keyAsk).cash && cashOf(old.scheme) === suggested
          ? suggestedCash(p, fair)
          : cashOf(old.scheme);
      const s = { ...old.scheme, cash: cash || undefined };
      const now = { ...old, value: old.value - cashOf(old.scheme) + cash, scheme: s };
      const f = forecastFor(next, s.discountId);
      setGuestCount(p.id, own ? null : guests);
      // No forecast for this discount: what staff typed stays as it is.
      if (f?.status !== "ok") return now;
      const rates = { useRate: f.use_rate, avgDiscount: f.avg_discount };
      if (cashOnly(s)) return { ...now, scheme: { ...s, ...rates } };
      return {
        ...now,
        value: Math.round(f.budget) + cashOf(s),
        scheme: {
          ...s,
          codes: codes ?? Math.min(f.suggested_codes, maxCodes(p, s.perUser)),
          ...rates,
        },
      };
    },
    [original, codes, state]
  );

  const reset = useCallback(async () => {
    const ready: ForecastState = {
      status: "ready",
      ...(await loadForecast(original.id, undefined, codes)),
    };
    const terms = termsFromForecast(original, ready);
    const fair = cashForecastOf(ready)?.amount ?? null;
    setGuestCount(original.id, null);
    return withCashAsk(original, terms, suggestedCash(original, fair));
  }, [original, codes]);

  return useMemo(() => {
    const shared = { guests: proposal.audienceSize, changeGuests, reset, retry };
    const cash = cashForecastOf(state);
    const start = (t: OfferTerms) =>
      withCashAsk(proposal, t, suggestedCash(proposal, cash?.amount ?? null));
    const forecast = (id: string) => {
      const f = forecastFor(state, id);
      return f?.status === "ok" ? f : null;
    };
    const base = termsFromForecast(proposal, state);
    return {
      ...shared,
      loading: state.status === "loading",
      terms: start(base),
      asks: counterAsks(proposal),
      forecast,
      reason: (id) => noForecastReason(state, id),
      rates: (id) => ratesFor(state, id),
      suggested: (id) => start({ ...base, value: Math.round(forecast(id)?.budget ?? 0) }).value,
      basedOn: (id) => forecast(id)?.closest_events.length ?? 0,
      cash,
      cashReason: noCashReason(state),
    };
  }, [proposal, state, retry, changeGuests, reset]);
}
