import { useEffect, useRef, useState, type ReactNode } from "react";
import { useProposals } from "../context/proposalStore";
import type { GrabService, PartnerKind, Proposal } from "../types/proposal";
import { BOOTH_SPOTS, PARTNER_KINDS, VISIBILITY_LABELS, suggestedCodes } from "../lib/partner";
import Icon, { type IconName } from "../components/Icon";
import { AiLabel, Button, Meter } from "../components/ui";
import { cn } from "../lib/cn";
import { eventDays, formatDates, isoFromToday } from "../lib/dates";

interface Props {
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

const serviceOptions: { id: GrabService; label: string; icon: IconName; live: boolean }[] = [
  { id: "ride", label: "Ride", icon: "car", live: true },
  { id: "food", label: "Food", icon: "bowl", live: false },
  { id: "mart", label: "Mart", icon: "store", live: false },
];

const STEPS = ["Upload", "Your event", "What you need", "What Grab gets"];

/** The signed-in organizer — their email comes from the account. */
const ACCOUNT_EMAIL = "events@brightstage.asia";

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
  note: "",
  visibility: ["booth", "logo", "banner", "announcement"],
  boothSpot: "", // the deck offers a booth but not where
  offerNote: "First call on our autumn fair",
};

type FieldKey = "kind" | "eventName" | "date" | "sizeId" | "location" | "visibility" | "boothSpot";

const FIELD_NAMES: Record<FieldKey, string> = {
  kind: "Event type",
  eventName: "Event name",
  date: "Dates",
  sizeId: "Guest count",
  location: "Venue",
  visibility: "Visibility",
  boothSpot: "Booth spot",
};

const labelsOf = (options: Option[], ids: string[]) =>
  options.filter((o) => ids.includes(o.id)).map((o) => o.label);

export default function OrganizerForm({ onSubmitted }: Props) {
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
  const [service, setService] = useState<GrabService>("ride");
  const [offerNote, setOfferNote] = useState("");
  const [visibility, setVisibility] = useState<string[]>([]);
  const [boothSpot, setBoothSpot] = useState("");
  const [email, setEmail] = useState(ACCOUNT_EMAIL);
  /** The real file, so the Grab team opens the document, not just its name. */
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  /** Fields the PDF filled, and the ones it could not find. */
  const [extracted, setExtracted] = useState<{ filled: number; missing: FieldKey[] } | null>(null);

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
      setExtracted({ filled: 9, missing: ["sizeId", "boothSpot"] });
      setReading(false);
      setStep(1);
    }, 1500);
    return () => clearTimeout(timer);
  }, [reading]);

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
  const stillMissing = (extracted?.missing ?? []).filter((k) => !values[k]);

  const stepDone = [
    file !== null && !reading,
    values.kind && values.eventName && values.date && values.sizeId && values.location,
    true, // everything left on this step is optional
    values.visibility && values.boothSpot && /\S+@\S+\.\S+/.test(email),
  ];

  const isLast = step === STEPS.length - 1;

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
      service,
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
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">New proposal</h2>
          <p className="mt-0.5 text-[13px] text-ink-3">{STEPS[step]}</p>
        </div>
        <span className="tnum rounded-full bg-muted-soft px-2.5 py-1 text-[11.5px] font-semibold text-ink-3">
          Step {step + 1} of {STEPS.length}
        </span>
      </div>
      <Meter value={((step + (stepDone[step] ? 1 : 0)) / STEPS.length) * 100} />

      {/* After the PDF is read: what was filled, and what still needs an answer. */}
      {step > 0 && extracted && (
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-card border p-3.5",
            stillMissing.length ? "border-warn-line bg-warn-soft/60" : "border-brand-line bg-brand-soft"
          )}
        >
          <Icon
            name={stillMissing.length ? "info" : "check-circle"}
            size={16}
            className={cn("mt-px shrink-0", stillMissing.length ? "text-warn" : "text-brand-dark")}
          />
          <div className="min-w-0 text-[12.5px] text-ink-2">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
              Check these details
              <AiLabel>Filled from {file?.name ?? "your PDF"}</AiLabel>
            </p>
            <p className="mt-0.5">
              We filled in {extracted.filled} answers from your proposal.{" "}
              {stillMissing.length
                ? `Still needed: ${stillMissing.map((k) => FIELD_NAMES[k]).join(", ")} — highlighted below.`
                : "Everything we need is there — check it looks right."}
            </p>
          </div>
        </div>
      )}

      {step === 0 && (
        <StepCard icon="upload" title="Upload your proposal — we'll fill in the rest">
          {reading ? (
            <div className="rounded-xl border border-line bg-canvas p-4">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                Reading your proposal…
              </p>
              <p className="mt-1 truncate text-[12px] text-ink-3">{file?.name}</p>
              <div className="mt-3 space-y-2">
                {[92, 76, 84, 60].map((w) => (
                  <div key={w} className="h-2.5 animate-pulse rounded bg-muted-soft" style={{ width: `${w}%` }} />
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
              <span className="text-[14px] font-semibold text-ink">
                {file ? file.name : "Choose your proposal PDF"}
              </span>
              <span className="text-[12px] text-ink-3">
                {file
                  ? "Uploaded — your answers are kept if you change it"
                  : "We read it and fill in the form. You check the details next."}
              </span>
              <span className="mt-1 inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-semibold text-white">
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
          <p className="text-[11.5px] text-ink-4">
            The Grab partnership team reads your PDF alongside the answers.
          </p>
        </StepCard>
      )}

      {step === 1 && (
        <StepCard icon="calendar" title="Your event">
          <Select
            label="What kind of event?"
            placeholder="Choose one"
            options={kindOptions}
            value={kind}
            onChange={(id) => setKind(id as PartnerKind)}
            missing={missing("kind")}
          />
          <Field
            label="Event name"
            value={eventName}
            onChange={setEventName}
            placeholder="Campus Career Fair"
            missing={missing("eventName")}
          />
          <DateRange
            start={date}
            end={endDate}
            onChange={(from, to) => {
              setDate(from);
              setEndDate(to);
            }}
          />
          <Select
            label="How many guests?"
            placeholder="Choose a range"
            options={sizeOptions}
            value={sizeId}
            onChange={setSizeId}
            missing={missing("sizeId")}
          />
          <Field
            label="Where is it?"
            value={location}
            onChange={setLocation}
            placeholder="Venue, city"
            missing={missing("location")}
          />
        </StepCard>
      )}

      {step === 2 && (
        <StepCard
          icon="ticket"
          title="What do you need from Grab?"
          blurb="Grab usually sponsors in kind — ride promo codes for your guests."
        >
          <div>
            <p className="text-[12px] font-semibold text-ink-2">Grab service</p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {serviceOptions.map((o) => {
                const on = service === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    disabled={!o.live}
                    aria-pressed={on}
                    onClick={() => setService(o.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[12.5px] transition-colors",
                      on
                        ? "border-brand bg-brand-soft font-semibold text-brand-dark"
                        : "border-line bg-surface text-ink-2",
                      !o.live && "cursor-not-allowed bg-canvas text-ink-4"
                    )}
                  >
                    <Icon name={o.icon} size={18} />
                    {o.label}
                    {!o.live && <span className="text-[10px] font-medium">Coming later</span>}
                  </button>
                );
              })}
            </div>
          </div>
          <MultiSelect
            label="Your key ask"
            placeholder="Select all that apply"
            options={askOptions}
            selected={askIds}
            onToggle={(id) => setAskIds(toggle(askIds, id))}
          />
          <Field
            label="Add a note"
            optional
            value={note}
            onChange={setNote}
            placeholder="Anything else you need?"
          />
        </StepCard>
      )}

      {step === 3 && (
        <StepCard
          icon="handshake"
          title="What does Grab get back?"
          blurb="This is what Grab weighs most — where your guests will see Grab."
        >
          <MultiSelect
            label="Visibility you can offer"
            placeholder="Choose all you can offer"
            options={visibilityOptions}
            selected={visibility}
            onToggle={(id) => setVisibility(toggle(visibility, id))}
            missing={missing("visibility")}
          />
          {wantsBooth && (
            <Select
              label="Where would the booth go?"
              placeholder="Choose a spot"
              help="Guests must walk past it — the entrance works best."
              options={boothOptions}
              value={boothSpot}
              onChange={setBoothSpot}
              missing={missing("boothSpot")}
            />
          )}
          <TextArea
            label="Add a note"
            optional
            value={offerNote}
            onChange={setOfferNote}
            placeholder="Anything else you can offer Grab?"
            help="A post to your followers, first call on your next event."
          />
          <Field
            label="Your email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="name@organizer.com"
            help="From your account. Grab replies here and in Messages."
          />
        </StepCard>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Button variant="secondary" size="lg" icon="arrow-left" onClick={() => setStep(step - 1)}>
            Back
          </Button>
        )}
        {isLast ? (
          <Button block size="lg" icon="send" disabled={!stepDone[3]} onClick={handleSubmit}>
            Submit proposal
          </Button>
        ) : (
          <Button
            block
            size="lg"
            iconRight="arrow-right"
            disabled={!stepDone[step]}
            onClick={() => setStep(step + 1)}
          >
            {step === 0 ? "Check the details" : "Continue"}
          </Button>
        )}
      </div>
    </div>
  );
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((v) => v !== id) : [...list, id];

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
    <section className="animate-rise space-y-3.5 rounded-card border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-start gap-2.5">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <Icon name={icon} size={18} />
        </div>
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold leading-tight text-ink">{title}</h3>
          {blurb && (
            <p className="mt-0.5 text-[12px] leading-relaxed text-ink-3">{blurb}</p>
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
      <span className="text-[12px] font-semibold text-ink-2">{label}</span>
      <div className="relative mt-1.5">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "w-full appearance-none rounded-xl border bg-surface py-2.5 pl-3 pr-9 text-sm outline-none transition-colors focus:border-brand",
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
    <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-warn">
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
      <p className="text-[12px] font-semibold text-ink-2">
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
        <p className="text-[12px] font-semibold text-ink-2">When is it?</p>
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
            // scroll-mb clears the sticky Continue bar, which floats over the
            // bottom of the scroll area and would otherwise cover the last week.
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
              <span className="text-[13px] font-semibold text-ink">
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
                  className="py-1 text-center text-[10px] font-semibold uppercase text-ink-4"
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
                      <span className="absolute inset-0.5 flex items-center justify-center rounded-lg bg-brand font-semibold text-white">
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
                  className="shrink-0 rounded-lg px-2 py-1 text-[12px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                >
                  {picking ? "Just one day" : "Done"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="mt-1 text-[11px] text-ink-4">
        {start ? "Tap to change" : "One day or several — tap to pick."}
      </p>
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
  help,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  optional?: boolean;
  help?: string;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-semibold text-ink-2">
        {label}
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
      <span className="text-[12px] font-semibold text-ink-2">
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-4">optional</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "mt-1.5 w-full rounded-xl border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand",
          missing ? "border-warn bg-warn-soft/40" : "border-line"
        )}
      />
      <MissingNote show={missing} />
      {help && <span className="mt-1 block text-[11px] text-ink-4">{help}</span>}
    </label>
  );
}
