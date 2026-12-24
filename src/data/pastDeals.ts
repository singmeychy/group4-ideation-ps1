import type { PartnerKind } from "@/types/proposal";
import type { AudienceSegment } from "@/shared/domain/partner";

/**
 * Partnerships Grab has already done. The value estimate and the promo
 * scheme both learn from these: what similar events were given, and what
 * share of their codes actually got used. Use rates differ a lot by kind —
 * career fairs send students home by ride, weddings mostly do not.
 *
 * Mock data. In a real portal these would come from closed deals.
 */
export interface PastDeal {
  id: string;
  name: string;
  partnerKind: PartnerKind;
  guests: number;
  audience: AudienceSegment;
  visibility: string[];
  /** USD Grab committed. */
  valueGiven: number;
  scheme: { discountId: string; codes: number };
  /** Optional — not every partner reported back. */
  results?: { codesUsed: number; newUsers: number; attendance: number };
  /** Added from a signed deal's results during this session. */
  fromPortal?: boolean;
}

export const PAST_DEALS: PastDeal[] = [
  {
    id: "d1",
    name: "RUPP Career Day 2025",
    partnerKind: "career-fair",
    guests: 1500,
    audience: "students",
    visibility: ["booth", "logo", "banner"],
    valueGiven: 350,
    scheme: { discountId: "pct50", codes: 330 },
    results: { codesUsed: 220, newUsers: 96, attendance: 1620 },
  },
  {
    id: "d2",
    name: "Phnom Penh Job Expo 2025",
    partnerKind: "career-fair",
    guests: 2500,
    audience: "young-pro",
    visibility: ["booth", "banner", "announcement"],
    valueGiven: 700,
    scheme: { discountId: "pct30", codes: 1250 },
    results: { codesUsed: 780, newUsers: 210, attendance: 2380 },
  },
  {
    id: "d3",
    name: "Tech Talent Fair",
    partnerKind: "career-fair",
    guests: 800,
    audience: "students",
    visibility: ["booth", "logo"],
    valueGiven: 300,
    scheme: { discountId: "pct50", codes: 270 },
    results: { codesUsed: 189, newUsers: 70, attendance: 860 },
  },
  {
    id: "d4",
    name: "Lakeside School Open House",
    partnerKind: "school",
    guests: 500,
    audience: "families",
    visibility: ["logo", "announcement"],
    valueGiven: 140,
    scheme: { discountId: "flat1", codes: 270 },
    results: { codesUsed: 140, newUsers: 30, attendance: 470 },
  },
  {
    id: "d5",
    name: "Northbridge Sports Day",
    partnerKind: "school",
    guests: 300,
    audience: "students",
    visibility: ["banner", "sticker"],
    valueGiven: 110,
    scheme: { discountId: "pct50", codes: 120 },
    results: { codesUsed: 68, newUsers: 22, attendance: 320 },
  },
  {
    id: "d6",
    name: "Westline Science Fair",
    partnerKind: "school",
    guests: 700,
    audience: "students",
    visibility: ["booth", "logo", "announcement"],
    valueGiven: 200,
    scheme: { discountId: "pct50", codes: 220 },
    results: { codesUsed: 123, newUsers: 41, attendance: 650 },
  },
  {
    id: "d7",
    name: "Sea Breeze Music Fest",
    partnerKind: "festival",
    guests: 3000,
    audience: "young-pro",
    visibility: ["booth", "logo", "banner", "social"],
    valueGiven: 900,
    scheme: { discountId: "pct30", codes: 2170 },
    results: { codesUsed: 1000, newUsers: 310, attendance: 3400 },
  },
  {
    id: "d8",
    name: "Riverside Night Market",
    partnerKind: "festival",
    guests: 1200,
    audience: "mixed",
    visibility: ["banner", "sticker"],
    valueGiven: 240,
    scheme: { discountId: "flat1", codes: 600 },
    // The organizer never sent numbers back.
  },
  {
    id: "d9",
    name: "Startup Week Summit",
    partnerKind: "corporate",
    guests: 900,
    audience: "business",
    visibility: ["logo", "announcement"],
    valueGiven: 240,
    scheme: { discountId: "flat1", codes: 650 },
    results: { codesUsed: 240, newUsers: 38, attendance: 780 },
  },
  {
    id: "d10",
    name: "Downtown Mall Opening",
    partnerKind: "corporate",
    guests: 2000,
    audience: "families",
    visibility: ["banner", "logo"],
    valueGiven: 300,
    scheme: { discountId: "pct30", codes: 1150 },
    results: { codesUsed: 334, newUsers: 70, attendance: 2600 },
  },
  {
    id: "d11",
    name: "Creator Meet & Greet",
    partnerKind: "kol",
    guests: 400,
    audience: "young-pro",
    visibility: ["social", "announcement"],
    valueGiven: 150,
    scheme: { discountId: "free5", codes: 140 },
    results: { codesUsed: 43, newUsers: 19, attendance: 430 },
  },
  {
    id: "d12",
    name: "Influencer Wedding Reception",
    partnerKind: "wedding",
    guests: 250,
    audience: "families",
    visibility: ["social"],
    valueGiven: 90,
    scheme: { discountId: "free5", codes: 140 },
    results: { codesUsed: 25, newUsers: 6, attendance: 240 },
  },
];

/** Share of a deal's codes that got used, when it reported back. */
export const dealUseRate = (d: PastDeal): number | null =>
  d.results ? d.results.codesUsed / d.scheme.codes : null;
