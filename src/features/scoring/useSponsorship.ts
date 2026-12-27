import { useEffect, useState } from "react";
import type { OfferTerms, Proposal } from "@/types/proposal";
import { fetchSponsorship, type Sponsorship } from "@/features/proposals/proposalsApi";
import { audienceSegment } from "@/shared/domain/partner";
import { schemeCost } from "@/shared/domain/scheme";

export function useSponsorship(p: Proposal) {
  const key = JSON.stringify({
    event_id: p.id,
    event_name: p.eventName,
    event_date: p.date || undefined,
    event_type: p.partnerKind,
    expected_guests: p.audienceSize,
    booth: p.visibility.includes("booth"),
    audience: [
      ...new Set(p.audienceType.split(",").map((a) => audienceSegment({ ...p, audienceType: a.trim() }))),
    ],
  });
  const [result, setResult] = useState<{ key: string; data?: Sponsorship; error?: string }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    fetchSponsorship(JSON.parse(key)).then(
      (data) => {
        if (active) setResult({ key, data });
      },
      () => {
        if (active) setResult({ key, error: "Sponsorship forecast unavailable." });
      },
    );
    return () => {
      active = false;
    };
  }, [key, attempt]);
  const current = result?.key === key ? result : undefined;
  const data = current?.data;
  function price(terms: OfferTerms) {
    const promo = data?.promo_options[terms.scheme.discountId];
    const scheme = {
      ...terms.scheme,
      useRate: promo?.status === "ok" ? promo.use_rate : 0,
      avgDiscount: promo?.status === "ok" ? promo.avg_discount : undefined,
    };
    return { ...terms, scheme, value: Math.round(schemeCost(scheme)) };
  }
  return { price, data, error: current?.error, retry: () => retry((n) => n + 1) };
}
