import type { Agreement, Proposal, ProposalStatus } from "@/types/proposal";
import { PAST_DEALS } from "@/data/pastDeals";
import { estimateScores } from "@/shared/domain/score";
import { meritValue } from "@/shared/domain/valuation";
import { recommendScheme } from "@/shared/domain/scheme";
import { draftCounterproposal } from "@/shared/domain/counterproposal";
import { draftAgreement } from "@/features/agreements/agreement";
import { isoFromToday } from "@/shared/format/dates";

/**
 * The proposals the demo starts with — one or more at every stage, so each
 * screen has something to show before anyone clicks. Event dates are set
 * relative to today so the demo never goes stale.
 *
 * The organizer in this demo is Brightstage (p1, p8, p11).
 */

const day = 86_400_000;
const now = Date.now();
const ago = (days: number) => now - days * day;

type Base = Omit<Proposal, "status" | "history">;

/** A proposal that has passed through `steps`, each [status, days ago]. */
function seed(
  base: Base,
  steps: [ProposalStatus, number][],
  opts: { unscored?: boolean } = {}
): Proposal {
  const history = steps.map(([status, d]) => ({ status, at: ago(d) }));
  return {
    ...base,
    scores: base.scores ?? (opts.unscored ? undefined : estimateScores(base as Proposal)),
    status: steps[steps.length - 1]![0],
    history,
  };
}

/** The offer the reviewer would have sent: the AI's recommendation as-is. */
function withOffer(p: Proposal, sentDaysAgo: number, round = 1): Proposal {
  const { terms } = recommendScheme(p, meritValue(p, PAST_DEALS).mid, PAST_DEALS);
  return {
    ...p,
    offer: { ...terms, message: draftCounterproposal(p, terms), sentAt: ago(sentDaysAgo), round },
  };
}

function withAgreement(p: Proposal, generatedDaysAgo: number, extra: Partial<Agreement> = {}): Proposal {
  return { ...p, agreement: { ...draftAgreement(p, p.offer!, ago(generatedDaysAgo)), ...extra } };
}

const MINE = "events@brightstage.asia";

export const mockProposals: Proposal[] = [
  seed(
    {
      id: "p1",
      eventName: "Campus Career Fair",
      partnerKind: "career-fair",
      contactEmail: MINE,
      date: isoFromToday(10),
      endDate: isoFromToday(11),
      location: "Phnom Penh, University Hall",
      audienceType: "University students, Young professionals",
      audienceSize: 1200,
      keyAsk: "Promo codes for guests, Pickup & drop-off point",
      codesNeeded: 300,
      inReturn: "Grab booth, Logo on materials, Banner at venue",
      visibility: ["booth", "logo", "banner"],
      boothSpot: "Entrance",
      cadence: "yearly",
      service: "ride",
      attachment: { name: "campus-career-fair.pdf", size: 1_840_000 },
      submittedAt: ago(2),
      isMine: true,
      scores: { audienceFit: 90, ridePotential: 85, visibility: 80, mutualBenefit: 78, longTerm: 75 },
    },
    [["submitted", 2]]
  ),
  seed(
    {
      id: "p2",
      eventName: "School Open Day",
      partnerKind: "school",
      contactEmail: "events@school.edu.kh",
      date: isoFromToday(31),
      location: "Phnom Penh, Riverside Campus",
      audienceType: "High school students and parents",
      audienceSize: 600,
      keyAsk: "Promo codes for guests",
      codesNeeded: 150,
      inReturn: "Logo on materials, Stage mention",
      visibility: ["logo", "announcement"],
      cadence: "quarterly",
      attachment: { name: "open-day.pdf", size: 920_000 },
      deckReadAt: ago(4),
      submittedAt: ago(5),
      scores: { audienceFit: 75, ridePotential: 72, visibility: 70, mutualBenefit: 72, longTerm: 78 },
    },
    [
      ["submitted", 5],
      ["in_review", 4],
    ]
  ),
  seed(
    {
      id: "p3",
      eventName: "Wedding (KOL)",
      partnerKind: "kol",
      contactEmail: "kol@example.com",
      date: isoFromToday(66),
      location: "Phnom Penh, Garden Venue",
      audienceType: "Mixed ages, family and friends",
      audienceSize: 300,
      keyAsk: "Standby rides for guests",
      codesNeeded: 80,
      inReturn: "Social media post",
      visibility: ["social"],
      cadence: "first",
      attachment: { name: "wedding-brief.pdf", size: 410_000 },
      submittedAt: ago(9),
      scores: { audienceFit: 45, ridePotential: 60, visibility: 50, mutualBenefit: 45, longTerm: 40 },
    },
    [["submitted", 9]]
  ),
  {
    ...withOffer(
      seed(
        {
          id: "p4",
          eventName: "Smart Tech Expo",
          partnerKind: "corporate",
          contactEmail: "partnerships@smart.example",
          date: isoFromToday(174),
          endDate: isoFromToday(177),
          location: "Phnom Penh, Koh Pich Convention Centre",
          audienceType: "Young professionals, Business & corporate",
          audienceSize: 4000,
          keyAsk: "Promo codes for guests, Cash sponsorship",
          codesNeeded: 1000,
          inReturn: "Grab booth, Logo on materials, Banner at venue, Stage mention",
          visibility: ["booth", "logo", "banner", "announcement"],
          boothSpot: "Main hall",
          cadence: "yearly",
          attachment: { name: "smart-expo-deck.pdf", size: 6_300_000 },
          deckReadAt: ago(30),
          submittedAt: ago(34),
          scores: { audienceFit: 72, ridePotential: 80, visibility: 88, mutualBenefit: 58, longTerm: 70 },
        },
        [
          ["submitted", 34],
          ["in_review", 30],
          ["offer_sent", 20],
          ["organizer_countered", 3],
        ]
      ),
      20
    ),
    counter: {
      changes: ["More codes", "Add cash sponsorship"],
      message:
        "Our crowd is 4,000 over four days — could Grab go to 2,000 codes and add a cash component for the stage?",
      at: ago(3),
    },
  },
  seed(
    {
      id: "p5",
      eventName: "School Open Day",
      partnerKind: "school",
      contactEmail: "office@northbridge.edu.kh",
      date: isoFromToday(39),
      location: "Phnom Penh, Northbridge Campus",
      audienceType: "High school students",
      audienceSize: 200,
      keyAsk: "Promo codes for guests",
      codesNeeded: 50,
      inReturn: "Banner at venue, Stickers / flyers",
      visibility: ["banner", "sticker"],
      cadence: "yearly",
      attachment: { name: "northbridge-open-day.pdf", size: 1_100_000 },
      submittedAt: ago(5),
    },
    [["submitted", 5]],
    { unscored: true }
  ),
  seed(
    {
      id: "p6",
      eventName: "School Open Day",
      partnerKind: "school",
      contactEmail: "events@westgate.edu.kh",
      date: isoFromToday(59),
      location: "Siem Reap, Westgate School",
      audienceType: "High school students and parents",
      audienceSize: 600,
      keyAsk: "Promo codes for guests, Pickup & drop-off point",
      codesNeeded: 150,
      inReturn: "Grab booth, Logo on materials",
      visibility: ["booth", "logo"],
      boothSpot: "Entrance",
      cadence: "quarterly",
      attachment: { name: "westgate-proposal.pdf", size: 2_450_000 },
      submittedAt: ago(5),
    },
    [["submitted", 5]],
    { unscored: true }
  ),
  seed(
    {
      // A past decision, so the Declined filter has something to show.
      id: "p7",
      eventName: "Riverside Cafe Opening",
      partnerKind: "corporate",
      contactEmail: "hello@riversidecafe.kh",
      date: isoFromToday(45),
      location: "Phnom Penh, Riverside",
      audienceType: "Neighbourhood regulars and families",
      audienceSize: 120,
      keyAsk: "Promo codes for guests",
      codesNeeded: 400,
      inReturn: "Logo on materials",
      visibility: ["logo"],
      cadence: "first",
      attachment: { name: "cafe-opening-brief.pdf", size: 640_000 },
      deckReadAt: ago(11),
      submittedAt: ago(12),
    },
    [
      ["submitted", 12],
      ["in_review", 11],
      ["declined", 10],
    ]
  ),
  withOffer(
    seed(
      {
        id: "p8",
        eventName: "Campus Music Night",
        partnerKind: "festival",
        contactEmail: MINE,
        date: isoFromToday(21),
        location: "Phnom Penh, Olympic Stadium Courtyard",
        audienceType: "University students",
        audienceSize: 800,
        keyAsk: "Promo codes for guests",
        codesNeeded: 200,
        inReturn: "Banner at venue, Stage mention, Social media post",
        visibility: ["banner", "announcement", "social"],
        cadence: "yearly",
        service: "ride",
        attachment: { name: "campus-music-night.pdf", size: 2_200_000 },
        deckReadAt: ago(4),
        submittedAt: ago(6),
        isMine: true,
      },
      [
        ["submitted", 6],
        ["in_review", 4],
        ["offer_sent", 1],
      ]
    ),
    1
  ),
  withOffer(
    seed(
      {
        id: "p9",
        eventName: "Startup Weekend Phnom Penh",
        partnerKind: "corporate",
        contactEmail: "team@startupweekend.kh",
        date: isoFromToday(30),
        endDate: isoFromToday(31),
        location: "Phnom Penh, Factory Campus",
        audienceType: "Young professionals",
        audienceSize: 600,
        keyAsk: "Promo codes for guests",
        codesNeeded: 150,
        inReturn: "Grab booth, Logo on materials, Social media post",
        visibility: ["booth", "logo", "social"],
        boothSpot: "Main hall",
        cadence: "quarterly",
        attachment: { name: "startup-weekend.pdf", size: 1_500_000 },
        deckReadAt: ago(12),
        submittedAt: ago(15),
      },
      [
        ["submitted", 15],
        ["in_review", 12],
        ["offer_sent", 6],
        ["offer_accepted", 1],
        ["pending_approval", 1],
      ]
    ),
    6
  ),
  withAgreement(
    withOffer(
      seed(
        {
          id: "p10",
          eventName: "Siem Reap Youth Run",
          partnerKind: "festival",
          contactEmail: "run@youthrun.org.kh",
          date: isoFromToday(40),
          location: "Siem Reap, Angkor Park Loop",
          audienceType: "Students, Young professionals",
          audienceSize: 1500,
          keyAsk: "Promo codes for guests, Pickup & drop-off point",
          codesNeeded: 400,
          inReturn: "Grab booth, Banner at venue, Stage mention",
          visibility: ["booth", "banner", "announcement"],
          boothSpot: "Entrance",
          cadence: "yearly",
          attachment: { name: "youth-run-2027.pdf", size: 3_100_000 },
          deckReadAt: ago(20),
          submittedAt: ago(24),
        },
        [
          ["submitted", 24],
          ["in_review", 20],
          ["offer_sent", 12],
          ["offer_accepted", 4],
          ["pending_approval", 4],
          ["approved", 2],
        ]
      ),
      12
    ),
    2
  ),
  withAgreement(
    withOffer(
      seed(
        {
          id: "p11",
          eventName: "Tech Talent Fair 2027",
          partnerKind: "career-fair",
          contactEmail: MINE,
          date: isoFromToday(25),
          location: "Phnom Penh, Diamond Island Exhibition Hall",
          audienceType: "University students",
          audienceSize: 900,
          keyAsk: "Promo codes for guests",
          codesNeeded: 250,
          inReturn: "Grab booth, Logo on materials, Social media post",
          visibility: ["booth", "logo", "social"],
          boothSpot: "Entrance",
          cadence: "yearly",
          service: "ride",
          attachment: { name: "tech-talent-fair-2027.pdf", size: 1_700_000 },
          deckReadAt: ago(26),
          submittedAt: ago(30),
          isMine: true,
        },
        [
          ["submitted", 30],
          ["in_review", 26],
          ["offer_sent", 18],
          ["offer_accepted", 10],
          ["pending_approval", 10],
          ["approved", 6],
          ["agreement_sent", 3],
        ]
      ),
      18
    ),
    6,
    { reviewedAt: ago(4), sentAt: ago(3) }
  ),
  withAgreement(
    withOffer(
      seed(
        {
          // Signed and over — the one place staff can enter results.
          id: "p12",
          eventName: "Phnom Penh Job Expo",
          partnerKind: "career-fair",
          contactEmail: "expo@jobexpo.com.kh",
          date: isoFromToday(-19),
          location: "Phnom Penh, Koh Pich Convention Centre",
          audienceType: "Young professionals, Graduates",
          audienceSize: 2000,
          keyAsk: "Promo codes for guests",
          codesNeeded: 500,
          inReturn: "Grab booth, Logo on materials, Banner at venue, Stage mention",
          visibility: ["booth", "logo", "banner", "announcement"],
          boothSpot: "Entrance",
          cadence: "yearly",
          attachment: { name: "job-expo-deck.pdf", size: 4_800_000 },
          deckReadAt: ago(68),
          submittedAt: ago(70),
        },
        [
          ["submitted", 70],
          ["in_review", 68],
          ["offer_sent", 60],
          ["offer_accepted", 55],
          ["pending_approval", 55],
          ["approved", 52],
          ["agreement_sent", 50],
          ["signed", 47],
        ]
      ),
      60
    ),
    52,
    { reviewedAt: ago(51), sentAt: ago(50), signedAt: ago(47), signedBy: "Sokha Chan" }
  ),
];
