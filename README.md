# Grab Event Partner — prototype

A clickable prototype of a partnership flow between event organizers and Grab.
One screen, three roles, one story: an organizer applies, Grab's team reviews
with an AI fit score, and the event's guests get a promo code for the ride there.

## Run it

```bash
npm install
npm run dev
```

## The demo

The tabs at the top right switch between the two roles. Each keeps its place,
so you can move back and forth mid-demo without losing your screen.

**Organizer** opens the Grab super app. Tapping *Partnership* enters the mini
app, which has its own bottom bar:

| Tab | What it does |
| --- | --- |
| Home | What the partnership is and how it works |
| Submit | The application form — the *Sample* button fills it in, so you never type during a pitch |
| Track | Every application and its status; tap one for the detail, chat and promo codes |
| Chat | Talk to the partnership team before applying |

**Grab team** is the internal dashboard, with a sidebar per feature:

| Section | What it does |
| --- | --- |
| Overview | KPIs, the pipeline by status, and the queue that needs a decision |
| Proposals | Every submission, sorted by fit — pick one for the score, extracted fields and the approve / negotiate / decline call, with a link through to its thread |
| Messages | One inbox: a thread per proposal plus the general enquiries, newest first |
| Promos | Codes issued and redeemed per approved event |
| Scoring model | What the five criteria mean, their weights and the score bands |

A run-through: submit from the *Submit* tab → switch to **Grab team** and
*Approve* → back to **Organizer**, open it in *Track* and *Claim promo codes*.
The redemption count then shows up on the Grab team's dashboard.

## How the fit score works

`src/lib/score.ts` holds the whole model: five criteria with fixed weights
(audience fit 30%, ride potential 25%, visibility 20%, mutual benefit 15%,
long-term 10%). A proposal submitted in the demo is scored by
`estimateScores`, which reads the event name, audience, size and the
visibility offered. `scoreInsights` turns the numbers into the plain-English
strengths and concerns shown next to the ring.

## Layout

```
src/
  components/   Icon (one SVG set), ui (Card/Button/Badge/Meter/ScoreRing/…),
                PhoneFrame, RoleSwitcher, GrabHome, the Partnership mini app
                (PartnershipApp/Nav/Home, ProposalTrack, OrganizerProposal,
                OrganizerChat) and the Grab team dashboard (StaffNav,
                StaffOverview, StaffMessages, StaffPromos, StaffScoring,
                ProposalDetail)
  pages/        OrganizerPage, StaffPage, OrganizerForm
  context/      proposalStore (reducer, context, useProposals) + provider
  lib/          score, status, threads, roles, cn
  data/         mockProposal — the three proposals the demo starts with
```

All state lives in one reducer in `src/context/proposalStore.ts` and resets on
reload. There is no backend.

### Styling

Tailwind v4. Every colour, radius and shadow is a token in the `@theme` block
of `src/index.css` — change the brand colour there and the whole prototype
follows. Icons are stroke-drawn SVGs in `src/components/Icon.tsx` rather than
emoji, so the UI looks identical on every machine.
