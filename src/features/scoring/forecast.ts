import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/shared/api/api";
import { fetchEstimates, type CashForecast, type Forecast } from "@/features/proposals/proposalsApi";
import type { Offer, OfferTerms, Proposal, PromoScheme } from "@/types/proposal";
import { counterAsks } from "@/shared/domain/partner";
import { askedCodes, askedDiscount, maxCodes, pickDiscount, rideAreaFor } from "@/shared/domain/scheme";
import { addDays } from "@/shared/format/dates";

/**
 * The promo-code cost forecast, from the backend's model over past events.
 * When it cannot say, nothing here fills the gap with a guess.
 */
export const FORECAST_TYPES = ["pct50", "pct30", "flat1", "free5"] as const;
export type ForecastType = (typeof FORECAST_TYPES)[number];

export type ForecastOk = Extract<Forecast, { status: "ok" }>;

export type CashForecastOk = Extract<CashForecast, { status: "ok" }>;

/** Everything forecast for one proposal: each kind of code, and cash. */
export interface Forecasts {
  by: Partial<Record<ForecastType, Forecast>>;
  cash: CashForecast;
}

export type ForecastReady = { status: "ready" } & Forecasts;

export type ForecastState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | ForecastReady;

const LOADING: ForecastState = { status: "loading" };

const cache = new Map<string, Promise<ForecastReady>>();

/** The ones that have arrived, so a screen can show them without a pause. */
const arrived = new Map<string, ForecastReady>();

/**
 * The past events as last seen, and a count that goes up each time they
 * change. The count is part of every key, so a change asks for all of them again.
 */
let version: string | null = null;
let epoch = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

function startOver() {
  epoch += 1;
  cache.clear();
  arrived.clear();
  listeners.forEach((l) => l());
}

/** What the server says the past events are now. Another version makes every forecast old. */
export function noteForecastVersion(now: string) {
  const changed = version !== null && version !== now;
  version = now;
  if (changed) startOver();
}

/** New results or a new sign-in can change every forecast. */
export const clearForecasts = () => {
  version = null;
  startOver();
};

const cacheKey = (id: string, guests: number, codes?: number) =>
  `${epoch}@${id}@${guests}@${codes ?? ""}`;

/**
 * With a number of codes asked for, the budget is what those codes should
 * cost. The forecast may have been worked out for another number of them.
 */
const forCodes = (f: Forecast, codes?: number): Forecast => {
  if (!codes || f.status !== "ok" || !f.codes) return f;
  const share = codes / f.codes;
  return {
    ...f,
    budget: f.expected_cost * share,
    range_low: f.expected_cost_low * share,
    range_high: f.expected_cost_high * share,
    suggested_codes: codes,
  };
};

/**
 * `guests` is the count the offer is sized on. `codes` is the number the
 * organizer asked for; left out, guests decide it.
 */
export function loadForecast(id: string, guests: number, codes?: number) {
  const key = cacheKey(id, guests, codes);
  let entry = cache.get(key);
  if (!entry) {
    const asked = epoch;
    entry = fetchEstimates(id, guests, codes).then(({ by, cash, version: seen }) => {
      const all: ForecastReady = {
        status: "ready",
        by: Object.fromEntries(
          FORECAST_TYPES.map((t) => [t, forCodes(by[t], codes)])
        ) as Forecasts["by"],
        cash,
      };
      // An answer from before the last change says nothing about now.
      if (asked === epoch) {
        arrived.set(key, all);
        noteForecastVersion(seen);
      }
      return all;
    });
    entry.catch(() => cache.delete(key));
    cache.set(key, entry);
  }
  return entry;
}

const TRY_AGAIN_AFTER = 60_000;

/** With `on` false nothing is asked for, and it stays loading. */
export function useForecast(id: string, guests: number, codes?: number, on = true) {
  useSyncExternalStore(subscribe, () => epoch);
  const [result, setResult] = useState<{ key: string; state: ForecastState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const own = cacheKey(id, guests, codes);
  const key = `${own}#${attempt}`;

  useEffect(() => {
    if (!on) return;
    let live = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    loadForecast(id, guests, codes).then(
      (state) => live && setResult({ key, state }),
      (err: unknown) => {
        if (!live) return;
        again = setTimeout(retry, TRY_AGAIN_AFTER);
        setResult({
          key,
          state: {
            status: "error",
            message: err instanceof ApiError ? err.message : "The forecast did not load.",
          },
        });
      }
    );
    return () => {
      live = false;
      clearTimeout(again);
    };
  }, [id, guests, codes, key, on, retry]);

  const state = result?.key === key ? result.state : (arrived.get(own) ?? LOADING);
  return { state, retry };
}

/** The forecast kept with an offer when it was sent. It covers the discount offered. */
export function savedForecast(offer: Offer, codes?: number): ForecastReady | null {
  const kept = offer.forecast;
  if (!kept) return null;
  return {
    status: "ready",
    by: kept.promo ? { [offer.scheme.discountId]: forCodes(kept.promo, codes) } : {},
    cash: kept.cash,
  };
}

export const forecastFor = (state: ForecastState, discountId: string): Forecast | null =>
  (state.status === "ready" && state.by[discountId as ForecastType]) || null;

/** Why there is no figure, in a sentence, or null when there is one. */
export function noForecastReason(state: ForecastState, discountId: string): string | null {
  if (state.status === "loading") return "Working out the forecast…";
  if (state.status === "error") return state.message;
  const f = forecastFor(state, discountId);
  if (!f) return "The forecast does not cover this discount.";
  return gapIn(f);
}

/** The same for the cash. */
export function noCashReason(state: ForecastState): string | null {
  if (state.status === "loading") return "Working out the forecast…";
  if (state.status === "error") return state.message;
  return gapIn(state.cash);
}

export const cashForecastOf = (state: ForecastState): CashForecastOk | null =>
  state.status === "ready" && state.cash.status === "ok" ? state.cash : null;

function gapIn(f: Forecast | CashForecast): string | null {
  if (f.status === "not_enough_data")
    return `Not enough data: ${f.events_available} similar past event${f.events_available === 1 ? "" : "s"}, ${f.needed} needed.`;
  if (f.status === "missing_fields")
    return `Not enough data: the proposal is missing ${f.missing.join(", ").replace(/_/g, " ")}.`;
  return null;
}

/** What a code of this type is expected to cost, for the scheme. */
export function ratesFor(
  state: ForecastState,
  discountId: string
): Pick<PromoScheme, "useRate" | "avgDiscount"> {
  const f = forecastFor(state, discountId);
  return f?.status === "ok"
    ? { useRate: f.use_rate, avgDiscount: f.avg_discount }
    : { useRate: 0, avgDiscount: undefined };
}

/**
 * The starting offer: the discount and codes they asked for, else the forecast's number.
 * Zero codes when there is neither.
 */
export function termsFromForecast(p: Proposal, state: ForecastState): OfferTerms {
  const asked = askedDiscount(p);
  const usual = pickDiscount(p);
  // Between 50% and 30% off, the one with the closest past events is the one
  // the forecast can speak for.
  const other = usual === "pct50" ? "pct30" : usual === "pct30" ? "pct50" : null;
  const close = (id: string) => {
    const f = forecastFor(state, id);
    return f?.status === "ok" ? f.closest_events.reduce((n, e) => n + e.match_count, 0) : -1;
  };
  const discountId = asked ?? (other && close(other) > close(usual) ? other : usual);
  const f = forecastFor(state, discountId);
  const ok = f?.status === "ok" ? f : null;
  return {
    value: ok ? Math.round(ok.budget) : 0,
    scheme: {
      discountId,
      codes: askedCodes(p) ?? (ok ? Math.min(ok.suggested_codes, maxCodes(p, 1)) : 0),
      validFrom: addDays(p.date, -1),
      validTo: addDays(p.endDate || p.date, 1),
      rideArea: rideAreaFor(p),
      perUser: 1,
      ...ratesFor(state, discountId),
    },
    asks: counterAsks(p).map((a) => a.id),
    inKind: /pickup|drop-off/i.test(p.keyAsk)
      ? ["Branded Grab pickup and drop-off point at the venue"]
      : [],
  };
}
