import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useProposals } from "../context/proposalStore";
import { SPONSOR_TIERS, type PartnerKind, type Proposal, type SponsorTier } from "../types/proposal";
import { BOOTH_SPOTS, PARTNER_KINDS, VISIBILITY_LABELS, suggestedCodes } from "../lib/partner";
import Icon, { type IconName } from "../components/Icon";
import { AiLabel, AiSpark, Button } from "../components/ui";
import { cn } from "../lib/cn";
import { eventDays, formatDates, isoFromToday } from "../lib/dates";

interface Props {
  /** The signed-in organizer's address — where Grab replies. */
  accountEmail: string;
  onSubmitted: () => void;
}

/* ------------------------------------------------------------- Options
 * Every answer that can be a tap is a tap. Free typing is limited to the
 * things we genuinely cannot guess: event name, venue and email.
 */

interface Option {
  id: string;
  label: string;
}

const kindOptions: Option[] = (Object.keys(PARTNER_KINDS) as PartnerKind[]).map((id) => ({
  id,
  label: PARTNER_KINDS[id].label,
}));

/** Guest count as a band — nobody knows their exact headcount up front. */
const sizeOptions: { id: string; label: string; value: number }[] = [
  { id: "s", label: "Under 100", value: 80 },
  { id: "m", label: "100 – 300", value: 200 },
  { id: "l", label: "300 – 1,000", value: 600 },
  { id: "xl", label: "1,000+", value: 1500 },
];

const askOptions: Option[] = [
  { id: "prizes", label: "Promo codes for guests" },
  { id: "pickup", label: "Pickup & drop-off point" },
  { id: "cash", label: "Cash sponsorship" },
];

const visibilityOptions: Option[] = Object.entries(VISIBILITY_LABELS).map(([id, label]) => ({
  id,
  label,
}));

const boothOptions: Option[] = Object.keys(BOOTH_SPOTS).map((id) => ({ id, label: id }));

const STEPS = ["What to include", "Upload", "Review & submit"];

/** What a proposal PDF should cover, and what the AI pulls out of each part. */
const CHECKLIST: { icon: IconName; title: string; detail: string }[] = [
  {
    icon: "calendar",
    title: "The event itself",
    detail: "Name, what kind of event it is, the dates and the venue.",
  },
  {
    icon: "users",
    title: "Who is coming",
    detail: "Roughly how many guests, and who they are — students, families, staff.",
  },
  {
    icon: "ticket",
    title: "What you need from Grab",
    detail: "Promo codes, a pickup point, cash sponsorship — and how guests would use it.",
  },
  {
    icon: "handshake",
    title: "What Grab gets back",
    detail: "A booth, your logo on materials, a banner, a stage mention, a social post.",
  },
  {
    icon: "mail",
    title: "Who to reply to",
    detail: "A contact name and email, so the team can come back to you.",
  },
];

/**
 * What "reading" the PDF finds. A stand-in for document extraction: the
 * same sample every time, with two answers deliberately missing so the
 * "Check these details" step has something to point at.
 */
const SAMPLE = {
  kind: "career-fair" as PartnerKind,
  eventName: "Spring Career Fair",
  date: isoFromToday(40),
  endDate: isoFromToday(41),
  sizeId: "", // not stated in the deck
  location: "Phnom Penh, Royal University Hall",
  audienceType: "University students, Young professionals",
  askIds: ["prizes", "pickup"],
  note: "• Codes for guests travelling to the fair\n• A pickup point at the main gate",
  visibility: ["booth", "logo", "banner", "announcement"],
  boothSpot: "", // the deck offers a booth but not where
  offerNote: "First call on our autumn fair",
};

type FieldKey = "kind" | "eventName" | "date" | "sizeId" | "location" | "visibility" | "boothSpot";

interface Fact {
  /** Stable id — also the row's DOM id, so a gap chip can scroll to it. */
  key: string;
  label: string;
  value: string;
  /** Read from the PDF by AI — marked so the organizer knows to check it. */
  ai?: boolean;
  /** Blank is fine; no warning, no "Add this". */
  optional?: boolean;
  /** The input that corrects this answer, shown in place of the row. */
  control: ReactNode;
}

const labelsOf = (options: Option[], ids: string[]) =>
  options.filter((o) => ids.includes(o.id)).map((o) => o.label);

/** "a, b and c" — a list a person would read out. */
const sentenceList = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** "a career fair", "an influencer event" — so the draft reads as a sentence. */
const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;

interface DraftInput {
  kind: PartnerKind | "";
  eventName: string;
  date: string;
  endDate: string;
  sizeId: string;
  location: string;
  audienceType: string;
  askIds: string[];
  note: string;
  tier?: SponsorTier;
  visibility: string[];
  boothSpot: string;
  offerNote: string;
}

/**
 * The proposal written out as prose, from the answers given so far. The
 * organizer reads this on the review step and rewrites it in their own
 * words — it is the one part of the submission that is not a field, so it
 * is where anything the form never asked about can still be said.
 */
function draftSummary(v: DraftInput): string {
  const name = v.eventName.trim() || "Our event";
  const kindLabel = v.kind ? withArticle(lower(PARTNER_KINDS[v.kind].label)) : "an event";
  const guests = sizeOptions.find((o) => o.id === v.sizeId)?.label.toLowerCase();

  const opening = [
    `${name} is ${kindLabel}`,
    v.location.trim() ? ` at ${v.location.trim()}` : "",
    v.date ? ` on ${formatDates(v.date, v.endDate || undefined)}` : "",
    guests ? `. We expect ${guests} guests` : "",
    v.audienceType.trim()
      ? `, mostly ${sentenceList(
          v.audienceType
            .split(",")
            .map((part) => lower(part.trim()))
            .filter(Boolean)
        )}`
      : "",
    ".",
  ].join("");

  const asks = labelsOf(askOptions, v.askIds).map(lower);
  const tierLabel = SPONSOR_TIERS.find((o) => o.id === v.tier)?.label;
  const askLine = [
    asks.length ? `We are asking Grab for ${sentenceList(asks)}` : "We are asking Grab to partner with us",
    tierLabel ? ` as a ${lower(tierLabel)} sponsor` : "",
    ".",
  ].join("");
  const ask = [askLine, v.note.trim()].filter(Boolean).join("\n");

  const offers = labelsOf(visibilityOptions, v.visibility).map(lower);
  const back = [
    offers.length ? `In return Grab gets ${sentenceList(offers)}.` : "",
    v.boothSpot ? `The booth would go at the ${lower(v.boothSpot)}.` : "",
    v.offerNote.trim(),
  ]
    .filter(Boolean)
    .join(" ");

  return [opening, ask, back].filter(Boolean).join("\n\n");
}

export default function OrganizerForm({ accountEmail, onSubmitted }: Props) {
  const { dispatch } = useProposals();

  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<PartnerKind | "">("");
  const [eventName, setEventName] = useState("");
  const [date, setDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sizeId, setSizeId] = useState("");
  const [location, setLocation] = useState("");
  const [audienceType, setAudienceType] = useState("");
  const [askIds, setAskIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [tier, setTier] = useState<SponsorTier | undefined>();
  const [offerNote, setOfferNote] = useState("");
  const [visibility, setVisibility] = useState<string[]>([]);
  const [boothSpot, setBoothSpot] = useState("");
  // An account made with a phone number alone carries "—" for an address,
  // which is a placeholder to read, not something to edit: start it blank
  // and the review step asks for it like any other missing answer.
  const [email, setEmail] = useState(accountEmail === "—" ? "" : accountEmail);
  /** The real file, so the Grab team opens the document, not just its name. */
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  /**
   * The proposal in prose. AI keeps it in step with the answers until the
   * organizer types in it; after that their words stand and the AI version
   * is only one tap away again.
   */
  /** The one answer being corrected, if any — key of a row in `groups`. */
  const [editing, setEditing] = useState<string | null>(null);
  /** The scrolling pane this form sits in, so each step can start at the top. */
  const root = useRef<HTMLDivElement>(null);
  const [summaryText, setSummaryText] = useState("");
  const [summaryEdited, setSummaryEdited] = useState(false);
  /** Which answers the AI filled, and the ones it could not find. */
  const [extracted, setExtracted] = useState<
    { filled: number; missing: FieldKey[]; found: string[] } | null
  >(null);

  const wantsBooth = visibility.includes("booth");

  // "Reading" the PDF: a short pause, then the answers it found.
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => {
      setKind(SAMPLE.kind);
      setEventName(SAMPLE.eventName);
      setDate(SAMPLE.date);
      setEndDate(SAMPLE.endDate);
      setSizeId(SAMPLE.sizeId);
      setLocation(SAMPLE.location);
      setAudienceType(SAMPLE.audienceType);
      setAskIds(SAMPLE.askIds);
      setNote(SAMPLE.note);
      setVisibility(SAMPLE.visibility);
      setBoothSpot(SAMPLE.boothSpot);
      setOfferNote(SAMPLE.offerNote);
      setExtracted({
        filled: 9,
        missing: ["sizeId", "boothSpot"],
        found: [
          "kind",
          "eventName",
          "date",
          "location",
          "audienceType",
          "askIds",
          "note",
          "visibility",
          "offerNote",
        ],
      });
      setReading(false);
      setStep(2);
    }, 1500);
    return () => clearTimeout(timer);
  }, [reading]);

  const draftInput: DraftInput = {
    kind,
    eventName,
    date,
    endDate,
    sizeId,
    location,
    audienceType,
    askIds,
    note,
    tier,
    visibility,
    boothSpot,
    offerNote,
  };
  const aiDraft = draftSummary(draftInput);
  /**
   * Until the organizer types, the box shows the AI draft and follows every
   * answer they change. Once they type, their own text stands and going
   * back to edit an answer no longer overwrites it.
   */
  const summaryValue = summaryEdited ? summaryText : aiDraft;

  // Each step starts at the top: carrying the last one's scroll position
  // drops people into the middle of the next screen.
  useEffect(() => {
    root.current?.closest(".scroll-quiet")?.scrollTo({ top: 0 });
  }, [step]);

  /** Open a row for editing and bring it into view, from anywhere on the page. */
  function editFact(key: string) {
    setEditing(key);
    requestAnimationFrame(() => {
      const row = document.getElementById(`fact-${key}`);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      row?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    });
  }

  function pickFile(f: File | null) {
    if (!f) return;
    setFile(f);
    // A second upload swaps the document but keeps answers already checked.
    if (!extracted) setReading(true);
  }

  const values: Record<FieldKey, boolean> = {
    kind: kind !== "",
    eventName: eventName.trim() !== "",
    date: date !== "",
    sizeId: sizeId !== "",
    location: location.trim() !== "",
    visibility: visibility.length > 0,
    boothSpot: !wantsBooth || boothSpot !== "",
  };
  /** Still empty and not found in the PDF — highlighted until answered. */
  const missing = (key: FieldKey) => !!extracted?.missing.includes(key) && !values[key];

  const readyToSend =
    values.kind &&
    values.eventName &&
    values.date &&
    values.sizeId &&
    values.location &&
    note.trim().length > 0 &&
    values.visibility &&
    values.boothSpot &&
    /\S+@\S+\.\S+/.test(email);

  const stepDone = [true, file !== null && !reading, readyToSend];

  const isLast = step === STEPS.length - 1;

  /* ---------------------------------------------------- Review summary
   * Every answer on one page. Each group reads as a list until it is
   * opened, and opens onto the real inputs — so a wrong answer is fixed
   * where it is read, with no walk back through the form.
   */
  const aiFilled = (key: string) => extracted?.found.includes(key) ?? false;

  /**
   * Everything the AI pulled out, as facts to proofread rather than fields
   * to fill. Each carries the control that corrects it, opened one at a
   * time and in place, so the page never turns back into a form.
   */
  const groups: { title: string; icon: IconName; facts: Fact[] }[] = [
    {
      title: "Your event",
      icon: "calendar",
      facts: [
        {
          key: "kind",
          label: "Event type",
          value: kind ? PARTNER_KINDS[kind].label : "",
          ai: aiFilled("kind"),
          control: (
            <Select
              label="What kind of event?"
              placeholder="Choose one"
              options={kindOptions}
              value={kind}
              onChange={(id) => setKind(id as PartnerKind)}
              missing={missing("kind")}
            />
          ),
        },
        {
          key: "eventName",
          label: "Event name",
          value: eventName.trim(),
          ai: aiFilled("eventName"),
          control: (
            <Field
              label="Event name"
              value={eventName}
              onChange={setEventName}
              placeholder="Campus Career Fair"
              missing={missing("eventName")}
            />
          ),
        },
        {
          key: "dates",
          label: "Dates",
          value: date ? formatDates(date, endDate || undefined) : "",
          ai: aiFilled("date"),
          control: (
            <DateRange
              start={date}
              end={endDate}
              onChange={(from, to) => {
                setDate(from);
                setEndDate(to);
              }}
            />
          ),
        },
        {
          key: "sizeId",
          label: "Guests",
          value: sizeOptions.find((o) => o.id === sizeId)?.label ?? "",
          ai: aiFilled("sizeId"),
          control: (
            <Select
              label="How many guests?"
              placeholder="Choose a range"
              options={sizeOptions}
              value={sizeId}
              onChange={setSizeId}
              missing={missing("sizeId")}
            />
          ),
        },
        {
          key: "location",
          label: "Venue",
          value: location.trim(),
          ai: aiFilled("location"),
          control: (
            <Field
              label="Where is it?"
              value={location}
              onChange={setLocation}
              placeholder="Venue, city"
              missing={missing("location")}
            />
          ),
        },
        {
          key: "audienceType",
          label: "Audience",
          value: audienceType.trim(),
          ai: aiFilled("audienceType"),
          optional: true,
          control: (
            <Field
              label="Who is coming?"
              optional
              value={audienceType}
              onChange={setAudienceType}
              placeholder="University students, young professionals"
            />
          ),
        },
      ],
    },
    {
      title: "What you need from Grab",
      icon: "ticket",
      facts: [
        {
          key: "tier",
          label: "Sponsorship",
          value: SPONSOR_TIERS.find((o) => o.id === tier)?.label ?? "",
          optional: true,
          control: (
            <div>
              <p className="text-[12px] font-medium text-ink-2">Type of sponsorship</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {SPONSOR_TIERS.map((o) => {
                  const on = tier === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTier(on ? undefined : o.id)}
                      className={cn(
                        "min-h-11 rounded-xl border px-2 text-[13px] transition-colors",
                        on
                          ? "border-brand bg-brand-soft font-medium text-brand-dark"
                          : "border-line bg-surface text-ink-2 hover:border-ink-4"
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ),
        },
        {
          key: "askIds",
          label: "Key ask",
          value: labelsOf(askOptions, askIds).join(", "),
          ai: aiFilled("askIds"),
          control: (
            <MultiSelect
              label="Your key ask"
              placeholder="Select all that apply"
              options={askOptions}
              selected={askIds}
              onToggle={(id) => setAskIds(toggle(askIds, id))}
            />
          ),
        },
        {
          key: "note",
          label: "Details",
          value: note.trim(),
          ai: aiFilled("note"),
          control: (
            <TextArea
              label="Details"
              required
              value={note}
              onChange={setNote}
              placeholder={"• How guests will use the codes\n• Where pickups happen\n• Anything else you need"}
            />
          ),
        },
      ],
    },
    {
      title: "What Grab gets back",
      icon: "handshake",
      facts: [
        {
          key: "visibility",
          label: "Visibility",
          value: labelsOf(visibilityOptions, visibility).join(", "),
          ai: aiFilled("visibility"),
          control: (
            <MultiSelect
              label="Visibility you can offer"
              placeholder="Choose all you can offer"
              options={visibilityOptions}
              selected={visibility}
              onToggle={(id) => setVisibility(toggle(visibility, id))}
              missing={missing("visibility")}
            />
          ),
        },
        ...(wantsBooth
          ? [
              {
                key: "boothSpot",
                label: "Booth spot",
                value: boothOptions.find((o) => o.id === boothSpot)?.label ?? "",
                ai: aiFilled("boothSpot"),
                control: (
                  <Select
                    label="Where would the booth go?"
                    placeholder="Choose a spot"
                    options={boothOptions}
                    value={boothSpot}
                    onChange={setBoothSpot}
                    missing={missing("boothSpot")}
                  />
                ),
              },
            ]
          : []),
        {
          key: "offerNote",
          label: "Note",
          value: offerNote.trim(),
          ai: aiFilled("offerNote"),
          optional: true,
          control: (
            <TextArea
              label="Add a note"
              optional
              value={offerNote}
              onChange={setOfferNote}
              placeholder="Anything else you can offer Grab?"
            />
          ),
        },
      ],
    },
    {
      title: "Who Grab replies to",
      icon: "mail",
      facts: [
        {
          key: "email",
          label: "Email",
          value: /\S+@\S+\.\S+/.test(email) ? email.trim() : "",
          control: (
            <Field
              label="Your email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="name@organizer.com"
            />
          ),
        },
      ],
    },
  ];

  /** Required answers still blank — the only thing standing between them and send. */
  const gaps = groups.flatMap((g) => g.facts).filter((f) => !f.optional && !f.value);

  function handleSubmit() {
    if (!file) return;

    const guests = sizeOptions.find((s) => s.id === sizeId)?.value ?? 0;
    // Promo codes are Grab's default in-kind support when nothing is picked.
    const picked = labelsOf(askOptions, askIds);
    const asks = picked.length ? picked : ["Promo codes for guests"];
    const now = Date.now();

    const proposal: Proposal = {
      id: `p${now}`,
      eventName: eventName.trim(),
      partnerKind: (kind || "other") as PartnerKind,
      contactEmail: email.trim(),
      date,
      endDate: endDate && endDate !== date ? endDate : undefined,
      location: location.trim(),
      audienceType,
      audienceSize: guests,
      keyAsk: [asks.join(", "), note.trim()].filter(Boolean).join(" — "),
      codesNeeded: suggestedCodes(guests),
      inReturn: [labelsOf(visibilityOptions, visibility).join(", "), offerNote.trim()]
        .filter(Boolean)
        .join(" — "),
      visibility,
      boothSpot: wantsBooth ? boothSpot : undefined,
      // Not asked — assumed from the event kind, confirmed in the chat.
      cadence: PARTNER_KINDS[(kind || "other") as PartnerKind].cadence,
      service: "ride",
      sponsorTier: tier,
      summary: summaryValue.trim() || undefined,
      attachment: { name: file.name, size: file.size, url: URL.createObjectURL(file) },
      status: "submitted",
      history: [{ status: "submitted", at: now }],
      submittedAt: now,
      isMine: true,
    };
    dispatch({ type: "add", proposal });
    onSubmitted();
  }

  return (
    /*
     * The form takes the page column, starting at the same edge as the
     * header above it. It can do that because nothing in it runs the full
     * width: the lists inside divide into two columns, and into three once
     * there is room, so every line stays near its own measure however wide
     * the window is.
     */
    <div ref={root} className="@container flex w-full min-w-0 flex-col space-y-3">
      <StepTimeline step={step} stepDone={stepDone} onGo={setStep} />

      {step === 0 && (
        <StepCard
          icon="clipboard"
          title="What your proposal should cover"
          blurb="Check your PDF says these five things. AI reads them straight out of it, so the more it covers, the less you type."
        >
          <ul className="space-y-2 border-t border-line pt-3 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-5 @2xl:gap-y-2.5 @2xl:space-y-0 @4xl:grid-cols-3">
            {CHECKLIST.map((item) => (
              <li key={item.title} className="flex items-start gap-2.5">
                <span className="mt-px grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft/70 text-brand-dark">
                  <Icon name={item.icon} size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium leading-snug text-ink">{item.title}</p>
                  <p className="text-[12px] leading-relaxed text-ink-3">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex items-start gap-2.5 rounded-xl bg-canvas px-3 py-2.5">
            <Icon name="info" size={15} className="mt-0.5 shrink-0 text-ink-4" />
            <p className="text-[12px] leading-relaxed text-ink-2">
              Missing a few of these? Upload it anyway — anything the AI cannot find is flagged on
              the next screen for you to fill in by hand.
            </p>
          </div>
        </StepCard>
      )}

      {step === 1 && (
        <StepCard
          icon="upload"
          title="Upload your proposal — AI fills in the rest"
          blurb="Drop in the PDF you already wrote. Nothing is sent to Grab until you press submit."
        >
          {/* The drop zone is the step; "how this works" is a note beside
              it once there is room, and above it when there is not. */}
          <div className="space-y-3 @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_15rem] @2xl:items-start @2xl:gap-3 @2xl:space-y-0 @4xl:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5 @2xl:col-start-2 @2xl:row-start-1">
              <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink">
                How this works
                <AiLabel />
              </p>
              <ol className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-ink-2">
                {[
                  "AI reads your PDF and answers the form for you.",
                  "You review every answer and fix anything it got wrong.",
                  "Whatever it could not find is flagged for you to add.",
                ].map((line, i) => (
                  <li key={line} className="flex gap-2">
                    <span className="tnum mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full bg-surface text-[10px] font-semibold text-brand-dark">
                      {i + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>
            {reading ? (
              <div className="rounded-xl border border-line bg-canvas p-4">
                <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                  Reading your proposal…
                </p>
                <p className="mt-1 truncate text-[12px] text-ink-3">{file?.name}</p>
                <div className="mt-3 space-y-2">
                  {[92, 76, 84, 60].map((w) => (
                    <div key={w} className="h-2.5 rounded bg-muted-soft" style={{ width: `${w}%` }} />
                  ))}
                </div>
              </div>
            ) : (
              <label
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                  file ? "border-brand-line bg-brand-soft" : "border-line hover:border-brand-line hover:bg-brand-soft/40"
                )}
              >
                <span className="grid h-12 w-12 place-items-center rounded-full bg-surface text-brand shadow-soft">
                  <Icon name={file ? "check-circle" : "upload"} size={22} />
                </span>
                <span className="text-[14px] font-medium text-ink">
                  {file ? file.name : "Choose your proposal PDF"}
                </span>
                <span className="text-[12px] text-ink-3">
                  {file
                    ? "Read by AI — your answers are kept if you change the file"
                    : "PDF, up to 10 MB. AI reads it; you review the answers next."}
                </span>
                <span className="mt-1 inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-medium text-white">
                  {file ? "Change file" : "Browse"}
                </span>
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => {
                    pickFile(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        </StepCard>
      )}

      {step === 2 && (
        <div className="space-y-3">
          {/* The document, and what came out of it. */}
          <div className="animate-rise rounded-card border border-line bg-surface p-3.5 shadow-soft">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted-soft text-ink-3">
                <Icon name="file" size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-ink">{file?.name}</p>
                <p className="flex items-center gap-1.5 text-[12px] text-ink-3">
                  <AiSpark size={11} />
                  {extracted ? `${extracted.filled} answers read from it` : "Attached"}
                </p>
              </div>
              <Button variant="secondary" icon="refresh" onClick={() => setStep(1)}>
                Replace
              </Button>
            </div>
          </div>

          {/* The only thing between them and sending: what AI could not find. */}
          {gaps.length > 0 && (
            <div className="animate-rise rounded-card border border-warn-line bg-warn-soft/60 p-3.5">
              <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <Icon name="info" size={15} className="shrink-0 text-warn" />
                {gaps.length === 1
                  ? "One detail wasn't in your PDF"
                  : `${gaps.length} details weren't in your PDF`}
              </p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
                Add them and you're ready to send. Tap one to jump straight to it.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {gaps.map((gap) => (
                  <button
                    key={gap.key}
                    type="button"
                    onClick={() => editFact(gap.key)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-warn-line bg-surface px-3 text-[13px] font-medium text-warn transition-colors hover:bg-warn-soft active:scale-[0.99]"
                  >
                    <Icon name="pen" size={13} />
                    Add {gap.label.toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* The proposal in prose — the one answer that is not a field, so
              anything the form never asked about can still be said here. */}
          <section className="animate-rise space-y-2.5 rounded-card border border-line bg-surface p-3.5 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-medium text-ink">In your own words</h3>
              {summaryEdited ? (
                <button
                  type="button"
                  onClick={() => setSummaryEdited(false)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-ink-3 transition-colors hover:bg-muted-soft hover:text-ink"
                >
                  <Icon name="refresh" size={13} />
                  Use the AI draft
                </button>
              ) : (
                <AiLabel />
              )}
            </div>
            <p className="text-[12px] leading-relaxed text-ink-3">
              {summaryEdited
                ? "Your wording — this is what gets sent."
                : "Written from your PDF. Change anything, or add what the PDF left out."}
            </p>
            <label className="block">
              <span className="sr-only">Your proposal in your own words</span>
              <textarea
                value={summaryValue}
                onChange={(e) => {
                  setSummaryEdited(true);
                  setSummaryText(e.target.value);
                }}
                rows={7}
                placeholder="Tell Grab about your event in your own words"
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm leading-relaxed text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand focus:bg-surface"
              />
            </label>
            <p className="tnum text-right text-[11px] text-ink-4">
              {summaryValue.trim()
                ? `${summaryValue.trim().split(/\s+/).length} words`
                : "Nothing written yet"}
            </p>
          </section>

          {/* The facts themselves: read down the page, tap one to correct it.
              Four short sections stacked would leave a column of white
              beside them, so a wide card pairs them up. */}
          <div className="grid gap-3 @2xl:grid-cols-2 @2xl:items-start">
          {groups.map((group) => (
            <section
              key={group.title}
              className="animate-rise overflow-hidden rounded-card border border-line bg-surface shadow-soft"
            >
              <h3 className="flex items-center gap-2 border-b border-line px-3.5 py-2.5 text-[12px] font-medium uppercase tracking-wide text-ink-3">
                <Icon name={group.icon} size={14} className="text-ink-4" />
                {group.title}
              </h3>
              <div className="divide-y divide-line">
                {group.facts.map((fact) => (
                  <FactRow
                    key={fact.key}
                    fact={fact}
                    open={editing === fact.key}
                    onOpen={() => editFact(fact.key)}
                    onDone={() => setEditing(null)}
                  />
                ))}
              </div>
            </section>
          ))}
          </div>

          <p className="flex items-start gap-1.5 px-1 pb-1 text-[11px] leading-relaxed text-ink-4">
            <AiSpark size={11} />
            <span>
              Answers with this mark were read from your PDF by AI, so they can be wrong. Whatever
              you change here is what gets sent.
            </span>
          </p>
        </div>
      )}

      {/*
        The step's action, directly under the step. It used to be pushed to
        the foot of the window by an `mt-auto`, which stranded it below a
        field of empty canvas whenever the step was short — and bought
        nothing, since a bottom-sticky last child has no room to travel and
        so never floated over anything anyway.

        Full width on a phone, where it is the thumb's target; from `sm` up it
        sizes to its label and sits at the end of the row, because a button as
        wide as the form reads as a banner rather than a thing to press.
      */}
      <div className="flex items-start gap-2 sm:justify-end">
        {step > 0 && (
          <Button variant="secondary" size="lg" icon="arrow-left" onClick={() => setStep(step - 1)}>
            Back
          </Button>
        )}
        {isLast ? (
          <div className="min-w-0 flex-1 sm:flex-none">
            <Button
              block
              size="lg"
              icon="send"
              disabled={!readyToSend}
              onClick={handleSubmit}
              aria-describedby={readyToSend ? undefined : "submit-blocked"}
            >
              Submit proposal
            </Button>
            {!readyToSend && (
              <p id="submit-blocked" className="mt-1.5 text-center text-[12px] text-warn">
                {gaps.length === 1
                  ? `Add ${gaps[0]!.label.toLowerCase()} first`
                  : `Add ${gaps.length} missing details first`}
              </p>
            )}
          </div>
        ) : (
          <Button
            block
            size="lg"
            iconRight="arrow-right"
            disabled={!stepDone[step]}
            onClick={() => setStep(step + 1)}
            className="sm:w-auto sm:px-7"
          >
            {step === 0 ? "Upload my proposal" : "Review the answers"}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Where you are in the three steps, for a screen with room to say it.
 *
 * A step already behind you is a way back — the form keeps every answer, so
 * returning to the upload or the checklist costs nothing. A step ahead is
 * named but not reachable: it would only show a page with nothing in it yet.
 */
/**
 * The three steps, across the top of the form.
 *
 * A bar and a "Step 2 of 3" tell you how far along you are; this tells you
 * what the steps actually are, which is the question anyone has on the first
 * screen of a form they have not filled before. A step already behind you is
 * a way back — the form keeps every answer, so returning costs nothing. A
 * step ahead is named but inert: it would only show a page with nothing in
 * it yet.
 *
 * Narrow, the labels would collide, so only the step you are on keeps its
 * name; the dots still say how many there are and how many are done.
 */
function StepTimeline({
  step,
  stepDone,
  onGo,
}: {
  step: number;
  stepDone: boolean[];
  onGo: (next: number) => void;
}) {
  return (
    <ol className="flex items-center gap-2 @lg:gap-3">
      {STEPS.map((label, i) => {
        const done = i < step && stepDone[i];
        const here = i === step;
        const back = i < step;

        return (
          <Fragment key={label}>
            {i > 0 && (
              <li
                aria-hidden
                className={cn(
                  "h-px min-w-4 flex-1 transition-colors",
                  i <= step ? "bg-brand/40" : "bg-line"
                )}
              />
            )}
            <li className="min-w-0 shrink-0">
              <button
                type="button"
                disabled={!back}
                onClick={() => onGo(i)}
                aria-current={here ? "step" : undefined}
                aria-label={`Step ${i + 1} of ${STEPS.length}: ${label}`}
                className={cn(
                  "flex min-w-0 items-center gap-2 rounded-full py-1 pr-1 transition-opacity",
                  back ? "hover:opacity-70" : "cursor-default"
                )}
              >
                <span
                  className={cn(
                    "tnum grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-[12px] font-semibold transition-colors",
                    here
                      ? "bg-brand text-white"
                      : done
                        ? "bg-brand-soft text-brand-dark"
                        : "border border-line bg-surface text-ink-4"
                  )}
                >
                  {done ? <Icon name="check" size={13} /> : i + 1}
                </span>
                <span
                  className={cn(
                    "min-w-0 truncate text-[13px]",
                    here ? "inline font-semibold text-ink" : "hidden @lg:inline",
                    done && "text-ink-2",
                    !done && !here && "text-ink-4"
                  )}
                >
                  {label}
                </span>
              </button>
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((v) => v !== id) : [...list, id];

/* -------------------------------------------------------------- FactRow
 * One thing the AI found, as a line you read rather than a field you fill.
 * Tapping it swaps that line — and only that line — for the control that
 * corrects it, so the page is a document being proofread, not a form.
 */

function FactRow({
  fact,
  open,
  onOpen,
  onDone,
}: {
  fact: Fact;
  open: boolean;
  onOpen: () => void;
  onDone: () => void;
}) {
  const blank = !fact.optional && !fact.value;

  if (open) {
    return (
      <div id={`fact-${fact.key}`} className="space-y-3 bg-brand-soft/40 p-3.5">
        {fact.control}
        <Button block icon="check" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <button
      id={`fact-${fact.key}`}
      type="button"
      onClick={onOpen}
      aria-label={`${fact.label}: ${fact.value || "not added yet"}. Edit`}
      className={cn(
        "flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors",
        blank ? "bg-warn-soft/50 hover:bg-warn-soft" : "hover:bg-muted-soft/50"
      )}
    >
      <span className="w-[34%] shrink-0 text-[12px] text-ink-3">{fact.label}</span>
      <span className="min-w-0 flex-1 text-[13px]">
        {fact.value ? (
          <span className="flex items-start gap-1.5">
            <span className="min-w-0 whitespace-pre-line break-words text-ink">{fact.value}</span>
            {fact.ai && <AiSpark size={12} />}
          </span>
        ) : fact.optional ? (
          <span className="text-ink-4">Not added</span>
        ) : (
          <span className="font-medium text-warn">Add this</span>
        )}
      </span>
      <Icon name="pen" size={14} className={cn("shrink-0", blank ? "text-warn" : "text-ink-4")} />
    </button>
  );
}

/* ------------------------------------------------------------ StepCard */

function StepCard({
  icon,
  title,
  blurb,
  children,
}: {
  icon: IconName;
  title: string;
  /** Optional one-liner under the title. */
  blurb?: string;
  children: ReactNode;
}) {
  return (
    <section className="animate-rise space-y-3 rounded-card border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-start gap-2.5">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <Icon name={icon} size={16} />
        </div>
        <div className="min-w-0 pt-0.5">
          <h3 className="text-[15px] font-medium leading-tight text-ink">{title}</h3>
          {blurb && (
            <p className="mt-1 text-[12px] leading-relaxed text-ink-3">{blurb}</p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

/* -------------------------------------------------------------- Select */

/**
 * A plain native <select>. On a phone this opens the OS picker, which is
 * one tap and one scroll however many options there are.
 */
function Select({
  label,
  options,
  value,
  onChange,
  placeholder,
  help,
  missing,
}: {
  label: string;
  options: Option[];
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
  help?: string;
  /** Not found in the uploaded PDF and still empty. */
  missing?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-ink-2">{label}</span>
      <div className="relative mt-1.5">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "min-h-11 w-full appearance-none rounded-xl border bg-surface py-2.5 pl-3 pr-9 text-sm outline-none transition-colors focus:border-brand",
            missing ? "border-warn bg-warn-soft/40" : "border-line",
            value ? "text-ink" : "text-ink-4"
          )}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((opt) => (
            <option key={opt.id} value={opt.id} className="text-ink">
              {opt.label}
            </option>
          ))}
        </select>
        <Icon
          name="arrow-right"
          size={15}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-ink-4"
        />
      </div>
      <MissingNote show={missing} />
      {help && <span className="mt-1 block text-[11px] text-ink-4">{help}</span>}
    </label>
  );
}

/** Flags a field the PDF did not answer, until it is filled in. */
function MissingNote({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-warn">
      <Icon name="info" size={11} />
      Not found in your PDF — please add
    </span>
  );
}

/* ---------------------------------------------------- MultiSelect */

/**
 * The same dropdown as Select, for questions that take more than one
 * answer: the panel holds checkboxes and stays open while you tick them.
 */
function MultiSelect({
  label,
  optional,
  help,
  placeholder,
  options,
  selected,
  onToggle,
  missing,
}: {
  label: string;
  optional?: boolean;
  help?: string;
  placeholder: string;
  options: Option[];
  selected: string[];
  onToggle: (id: string) => void;
  missing?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Tapping anywhere else closes the panel, as a native picker would.
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const chosen = options.filter((o) => selected.includes(o.id));
  const summary =
    chosen.length === 0
      ? placeholder
      : chosen.length <= 2
        ? chosen.map((o) => o.label).join(", ")
        : `${chosen.length} selected`;

  return (
    <div ref={box}>
      <p className="text-[12px] font-medium text-ink-2">
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-4">optional</span>}
      </p>
      <div className="relative mt-1.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl border bg-surface py-2.5 pl-3 pr-9 text-left text-sm transition-colors",
            open ? "border-brand" : missing ? "border-warn bg-warn-soft/40" : "border-line",
            chosen.length ? "text-ink" : "text-ink-4"
          )}
        >
          <span className="min-w-0 flex-1 truncate">{summary}</span>
          <Icon
            name="arrow-right"
            size={15}
            className={cn(
              "absolute right-3 top-1/2 -translate-y-1/2 text-ink-4 transition-transform",
              open ? "-rotate-90" : "rotate-90"
            )}
          />
        </button>

        {open && (
          <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
            {options.map((opt) => {
              const on = selected.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => onToggle(opt.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[13px] transition-colors",
                    on ? "bg-brand-soft text-brand-dark" : "text-ink-2 hover:bg-canvas"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-4 w-4 shrink-0 place-items-center rounded border",
                      on ? "border-brand bg-brand text-white" : "border-line"
                    )}
                  >
                    {on && <Icon name="check" size={11} />}
                  </span>
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <MissingNote show={missing} />
      {help && <p className="mt-1 text-[11px] text-ink-4">{help}</p>}
    </div>
  );
}

/* ----------------------------------------------------------- DateRange */

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** The Monday-first grid of a month, padded with the days either side. */
function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Sunday is 0, but weeks start Monday
  const cells: Date[] = [];
  for (let i = 0; i < 42; i += 1) {
    cells.push(new Date(year, month, 1 - lead + i));
  }
  return cells;
}

/**
 * Reads as a normal field until it is tapped, then drops a calendar where
 * one tap sets the start and the next the end — the same gesture as booking
 * a hotel, so nobody has to think about which of two boxes they are filling.
 */
function DateRange({
  start,
  end,
  onChange,
}: {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const today = startOfToday();
  const anchor = start ? new Date(`${start}T00:00:00`) : today;
  const [view, setView] = useState(() => new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  /** Shade the half-picked range as the pointer moves, before the second tap. */
  const [hover, setHover] = useState("");

  // Tapping anywhere else closes the calendar, as a native picker would.
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  // The calendar is taller than the space left below the field, so bring the
  // whole of it into view rather than leaving the last week under the fold.
  useEffect(() => {
    if (!open) return;
    panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  const picking = start !== "" && end === "";
  const days = eventDays(start, end);
  const provisionalEnd = end || (picking && hover > start ? hover : "");

  function pick(value: string) {
    if (!picking) {
      onChange(value, "");   // first tap, or starting over
      setHover("");
      return;
    }
    if (value < start) {
      onChange(value, "");   // tapped earlier than the start — make it the new start
      return;
    }
    onChange(start, value === start ? "" : value);
    if (value !== start) setOpen(false);   // range closed; get out of the way
  }

  function shift(months: number) {
    setView((v) => new Date(v.getFullYear(), v.getMonth() + months, 1));
  }

  const cells = monthGrid(view.getFullYear(), view.getMonth());
  const canGoBack =
    view.getFullYear() > today.getFullYear() ||
    (view.getFullYear() === today.getFullYear() && view.getMonth() > today.getMonth());

  return (
    <div ref={box}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-medium text-ink-2">When is it?</p>
        {start && (
          <span className="text-[11px] text-ink-4">{days > 1 ? `${days} days` : "1 day"}</span>
        )}
      </div>

      <div className="mt-1.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl border bg-surface py-2.5 pl-3 pr-3 text-left text-sm transition-colors",
            open ? "border-brand" : "border-line",
            start ? "text-ink" : "text-ink-4",
          )}
        >
          <span className="min-w-0 flex-1 truncate">
            {start ? formatDates(start, end) : "Pick your dates"}
          </span>
          <Icon name="calendar" size={15} className="shrink-0 text-ink-4" />
        </button>

        {open && (
          <div
            ref={panel}
            // scroll-mb leaves room beneath, so a calendar opened near the
            // bottom of the scroll area is scrolled fully into view.
            className="mt-1.5 scroll-mb-24 rounded-xl border border-line bg-canvas p-3"
          >
            {/* Month navigation */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => shift(-1)}
                disabled={!canGoBack}
                aria-label="Previous month"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-canvas disabled:opacity-30"
              >
                <Icon name="arrow-left" size={16} />
              </button>
              <span className="text-[13px] font-medium text-ink">
                {view.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
              </span>
              <button
                type="button"
                onClick={() => shift(1)}
                aria-label="Next month"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-canvas"
              >
                <Icon name="arrow-right" size={16} />
              </button>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-y-0.5">
              {WEEKDAYS.map((d, i) => (
                <span
                  key={i}
                  className="py-1 text-center text-[11px] font-medium text-ink-4"
                >
                  {d}
                </span>
              ))}

              {cells.map((cell) => {
                const value = iso(cell);
                const outside = cell.getMonth() !== view.getMonth();
                const past = cell < today;
                const isStart = value === start;
                const isEnd = value === provisionalEnd;
                const inside =
                  start !== "" &&
                  provisionalEnd !== "" &&
                  value > start &&
                  value < provisionalEnd;

                return (
                  <button
                    key={value}
                    type="button"
                    disabled={past}
                    onClick={() => pick(value)}
                    onMouseEnter={() => picking && setHover(value)}
                    className={cn(
                      "relative h-9 text-[13px] tnum transition-colors",
                      // Square band behind the middle of the range, so days join up
                      inside && "bg-brand-soft text-ink",
                      isStart && provisionalEnd && "rounded-l-lg bg-brand-soft",
                      isEnd && "rounded-r-lg bg-brand-soft",
                      !inside && !isStart && !isEnd && "rounded-lg hover:bg-canvas",
                      past && "text-ink-4 opacity-40 hover:bg-transparent",
                      outside && !past && "text-ink-4",
                      !outside && !past && !inside && "text-ink-2",
                    )}
                  >
                    {isStart || isEnd ? (
                      <span className="absolute inset-0.5 flex items-center justify-center rounded-lg bg-brand font-medium text-white">
                        {cell.getDate()}
                      </span>
                    ) : (
                      cell.getDate()
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-2">
              <span className="min-w-0 truncate text-[11px] text-ink-4">
                {picking ? "Tap the last day" : start ? formatDates(start, end) : "Tap the first day"}
              </span>
              {start && (
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="shrink-0 rounded-lg px-2 py-1 text-[12px] font-medium text-brand transition-colors hover:bg-brand-soft"
                >
                  {picking ? "Just one day" : "Done"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

/* ------------------------------------------------------------ TextArea */

/** Field's multi-line sibling, for the answers that need a sentence. */
function TextArea({
  label,
  value,
  onChange,
  placeholder,
  optional,
  required,
  help,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  optional?: boolean;
  required?: boolean;
  help?: string;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-ink-2">
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
        {optional && <span className="ml-1.5 font-normal text-ink-4">optional</span>}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="mt-1.5 w-full resize-none rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
      />
      {help && <span className="mt-1 block text-[11px] text-ink-4">{help}</span>}
    </label>
  );
}

/* --------------------------------------------------------------- Field */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  optional,
  help,
  missing,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  optional?: boolean;
  help?: string;
  missing?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-ink-2">
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-4">optional</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "mt-1.5 min-h-11 w-full rounded-xl border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand",
          missing ? "border-warn bg-warn-soft/40" : "border-line"
        )}
      />
      <MissingNote show={missing} />
      {help && <span className="mt-1 block text-[11px] text-ink-4">{help}</span>}
    </label>
  );
}
