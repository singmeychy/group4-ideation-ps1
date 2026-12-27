> **EventDesk V2 update** · Use `VITE_API_URL=http://localhost:3000/api` for local Nest.
> The staff portal calls `POST /api/forecast/sponsorship` with synthetic V2 history.
> Run Docker Compose in the backend's `eventdesk-ai` folder on port 8001.
> Nest needs `MODEL_URL=http://localhost:8001` and the same private `AI_SERVICE_KEY` as EventDesk AI.
> The standalone forecast page uses a V2 percentage-discount sample. Older model setup instructions below are historical.

# Grab Event Partner Portal — prototype

A clickable prototype of a third-party web portal, operated by EventDesk, through
which event organizers propose partnerships to Grab. Grab's partnership team
reviews each proposal with AI help, sends an offer, approves it internally and
signs an agreement — all in the portal.

The AI saves reviewers time. It **recommends the offer**: it summarises and
checks the proposal, estimates the value it merits, recommends a promo scheme
and what Grab asks back, and drafts the counterproposal and the agreement.
**People make every decision** — approve, decline, send. The portal never
creates promo codes; Grab issues them from its own systems once an agreement
is signed. Everything is mock data, in memory, with no backend or real APIs.

## Run it

```bash
npm install
npm run dev
```

## The demo

Two separate portals, told apart by the address. Each shows its own sign-in
and nothing else, and a session opens one portal and never the other.

| Address | Portal | Sign in as |
| --- | --- | --- |
| `/` | Event Partner Portal (organizer) | Sign in (prefilled: events@brightstage.asia · `grab1234`) or create an account |
| `/admin` | Admin console (Grab staff) | lina.sok@grab.com · `grab1234` · code `12345` |

Signed in at one address and opening the other is refused, with the account
that is in the way named on screen.

**Event Partner Portal** is the **Grab Event Partner Portal · operated by
EventDesk** — one responsive web app, built so it can be embedded in the Grab
app later as a mini app. Below `md` the tabs sit in a bottom bar and the account
opens as a sheet; above it they move into the header:

| Tab | What it does |
| --- | --- |
| Home | What the partnership is, how it works, anything waiting on you |
| New proposal | Upload your proposal PDF first — the portal "reads" it, fills in the form and highlights what it could not find. Then check the details in three short steps. |
| My proposals | Every proposal and its stage. Open one to accept Grab's offer, propose changes, or sign the agreement (typed name + checkbox). |
| Messages | One thread per proposal with the Grab partnership team, and a private general thread before applying |

The organizer never sees Grab's internal approval: those stages read
"Grab is finalising".

**Grab partnership team** is the internal dashboard:

| Section | What it does |
| --- | --- |
| Overview | Waiting for review, offers with organizers, awaiting approval, out for signature, average days from submission to signed, value committed this month |
| Proposals | The queue (waiting longest first, or by estimated value). Open one for the AI review: summary, organizer check, value estimate, recommended offer and a draft counterproposal — then *Send offer*, *Ask for more info* or *Decline*. |
| Approvals | Internal sign-off on accepted offers: value, cost and scheme. *Approve* drafts the agreement; *Send back* returns it to review. |
| Agreements | AI drafts from one standard template. Edit, *Mark reviewed*, *Send to organizer*. Signed deals show the signature and date; after the event, staff can enter results. |
| Messages | Every thread, with quick counter-asks while a proposal is in review |
| Budget | *Coming next* preview: a monthly budget, what is committed, and an AI-suggested split across pending proposals by merit. Suggestion only. |

A run-through: **New proposal** → upload any PDF → submit. Switch to **Grab
partnership team** → *Proposals* → open it → *Send offer to organizer*. Back to
**Organizer portal** → *My proposals* → *Accept offer*. **Grab partnership team**
→ *Approvals* → *Approve* → *Review agreement* → *Mark reviewed* → *Send to
organizer*. **Organizer portal** → sign. Both sides now show "Signed" and the
date. The seed data has a proposal at every stage, so any step can be shown on
its own.

## Workflow

```
submitted → in_review → offer_sent → offer_accepted → pending_approval → approved → agreement_sent → signed
                            ↘ organizer_countered (back in review)            (internal only)
any open stage → declined
```

Statuses live in `src/types/proposal.ts`; staff and organizer labels in
`src/lib/status.ts`.

## How the AI recommendation works

All of it is mock logic in `src/lib/`, standing in for model calls:

- **`review.ts`** — the 2–3 sentence AI summary, and the organizer check
  (event page, venue, past events, business registration for 1,000+ guests)
  with made-up source labels.
- **`valuation.ts`** — `meritValue(p)` returns `{ low, mid, high }` in USD.
  It finds the three most similar past deals (`src/data/pastDeals.ts`, matched
  on event kind, guest count, audience and visibility) and uses their value per
  guest as a baseline. The five weighted criteria from `score.ts` (audience fit,
  ride potential, visibility, mutual benefit, long-term) move it up or down by
  up to 30%, each with a one-line reason such as "Students = core long-term
  riders (+)". Fewer close matches widen the range. Staff set the final value.
- **`scheme.ts`** — `recommendScheme(p, value)` picks a discount from
  `DISCOUNTS` (`promo.ts`) and sizes the codes so that codes × expected use rate
  × average discount ≈ the value. The use rate comes from similar past deals
  that reported results. Validity is the event dates ± 1 day, the ride area is
  to/from the venue, one code per user. It also returns what Grab asks back
  (`counterAsks` in `partner.ts`). Every field is editable.
- **`counterproposal.ts`** — the draft message built from the offer;
  *Regenerate* cycles its wording. Internal value and cost are never included.
- **`agreement.ts`** — one standard template filled from the approved terms:
  parties, event, what Grab provides, partner deliverables with due dates,
  reporting, term and placeholder clauses.

Results entered on a signed deal join the past deals, so the next estimate for
a similar event learns from it.

## Layout

```
src/
  components/   ui (Card/Button/Badge/…), Icon, the doors (OrganizerLogin,
                StaffLogin, NoAccess), the organizer portal (OrganizerPortal,
                PortalHome, ProposalTrack, OrganizerProposal, OrganizerChat),
                the staff dashboard (StaffNav, StaffOverview, ProposalDetail,
                AiReview, OfferEditor, OfferSummary, StaffApprovals,
                StaffAgreements, AgreementView, StaffMessages, StaffScoring)
  pages/        OrganizerForm, StaffPage
  context/      proposalStore (reducer, context, useProposals) + provider
  lib/          valuation, scheme, review, counterproposal, agreement, score,
                scoring, partner, promo, status, threads, dates, styles,
                roles + session (who may open which portal)
  data/         mockProposal (a proposal at every stage), pastDeals
```

State lives in one reducer in `src/store/proposalStore.ts`. Submitted proposals
and chat messages are stored by the API: `ProposalContext.tsx` loads them on
sign-in and asks for new messages every 5 seconds. Everything else (reviews,
offers, approvals, agreements) and the seeded demo proposals, chat included,
still live in the tab and reset on reload.

### Styling

Tailwind v4. Every colour, radius and shadow is a token in the `@theme` block
of `src/index.css`. Icons are stroke-drawn SVGs in `src/components/Icon.tsx`
rather than emoji, so the UI looks identical on every machine.
