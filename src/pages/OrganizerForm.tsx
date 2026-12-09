import { useEffect, useRef, useState, type ReactNode } from "react";
import { useProposals } from "../context/proposalStore";
import type { PartnerKind, Proposal } from "../types/proposal";
import {
  BOOTH_SPOTS,
  PARTNER_KINDS,
  suggestedCodes,
} from "../lib/partner";
import Icon, { type IconName } from "../components/Icon";
import { Button, Meter, ScreenHeader } from "../components/ui";
import { cn } from "../lib/cn";
import { eventDays, formatDates } from "../lib/dates";

interface Props {
  onSubmitted: () => void;
}

/* ------------------------------------------------------------- Options
 * Every answer that can be a tap is a tap. Free typing is limited to the
 * three things we genuinely cannot guess: event name, venue and email.
 */

interface Option {
  id: string;
  label: string;
}

const kindOptions: Option[] = (
  Object.keys(PARTNER_KINDS) as PartnerKind[]
).map((id) => ({ id, label: PARTNER_KINDS[id].label }));

/** Guest count as a band — nobody knows their exact headcount up front. */
const sizeOptions: { id: string; label: string; value: number }[] = [
  { id: "s", label: "Under 100", value: 80 },
  { id: "m", label: "100 – 300", value: 200 },
  { id: "l", label: "300 – 1,000", value: 600 },
  { id: "xl", label: "1,000+", value: 1500 },
];

const askOptions: Option[] = [
  { id: "prizes", label: "Promo codes for guests" },
  { id: "cash", label: "Cash sponsorship" },
];

const visibilityOptions: Option[] = [
  { id: "booth", label: "Grab booth" },
  { id: "logo", label: "Logo on materials" },
  { id: "banner", label: "Banner at venue" },
  { id: "sticker", label: "Stickers / flyers" },
  { id: "announcement", label: "Stage mention" },
  { id: "social", label: "Social media post" },
];

const boothOptions: Option[] = Object.keys(BOOTH_SPOTS).map((id) => ({
  id,
  label: id,
}));

const STEPS = ["Your event", "What you need", "What Grab gets"];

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
  const [askIds, setAskIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [offerNote, setOfferNote] = useState("");
  const [visibility, setVisibility] = useState<string[]>([]);
  const [boothSpot, setBoothSpot] = useState("");
  const [email, setEmail] = useState("");
  /** The real file, so the Grab team opens the document, not just its name. */
  const [file, setFile] = useState<File | null>(null);

  const wantsBooth = visibility.includes("booth");

  const stepDone = [
    kind !== "" && eventName.trim() !== "" && date !== "" && sizeId !== "" && location.trim() !== "",
    true, // everything left on this step is optional
    visibility.length > 0 &&
      (!wantsBooth || boothSpot !== "") &&
      file !== null &&
      /\S+@\S+\.\S+/.test(email),
  ];

  const isLast = step === STEPS.length - 1;

  function handleSubmit() {
    // Step 3 cannot be completed without a deck, so this never fires early.
    if (!file) return;

    const size = sizeOptions.find((s) => s.id === sizeId);
    const guests = size?.value ?? 0;
    // Promo codes are Grab's default in-kind support when nothing is picked.
    const picked = labelsOf(askOptions, askIds);
    const asks = picked.length ? picked : ["Promo codes for guests"];

    const proposal: Proposal = {
      id: `p${Date.now()}`,
      eventName: eventName.trim(),
      partnerKind: (kind || "other") as PartnerKind,
      contactEmail: email.trim(),
      date,
      endDate: endDate && endDate !== date ? endDate : undefined,
      location: location.trim(),
      // No longer asked — the team reads the audience from the event kind.
      audienceType: "",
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
      attachment: {
        name: file.name,
        size: file.size,
        url: URL.createObjectURL(file),
      },
      status: "new",
      submittedAt: Date.now(),
      isMine: true,
    };
    dispatch({ type: "add", proposal });
    onSubmitted();
  }

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader
        title={STEPS[step]}
        subtitle="Partner with Grab"
        onBack={step > 0 ? () => setStep(step - 1) : undefined}
        right={
          <span className="tnum shrink-0 rounded-full bg-muted-soft px-2.5 py-1 text-[11.5px] font-semibold text-ink-3">
            {step + 1} / {STEPS.length}
          </span>
        }
      />
      <Meter
        value={((step + (stepDone[step] ? 1 : 0)) / STEPS.length) * 100}
        className="rounded-none"
      />

      <div className="flex-1 px-4 py-4">
        {step === 0 && (
          <StepCard
            icon="calendar"
            title="Tell us what you're running"
            // blurb="Any event works — a fair, a shop opening, even a wedding."
          >
            <Select
              label="What kind of event?"
              placeholder="Choose one"
              options={kindOptions}
              value={kind}
              onChange={(id) => setKind(id as PartnerKind)}
            />
            <Field
              label="Event name"
              value={eventName}
              onChange={setEventName}
              placeholder="Campus Career Fair"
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
            />
            <Field
              label="Where is it?"
              value={location}
              onChange={setLocation}
              placeholder="Venue, city"
            />
          </StepCard>
        )}

        {step === 1 && (
          <StepCard
            icon="ticket"
            title="What do you need from Grab?"
            blurb="Grab usually sponsors in kind — promo codes your guests use to ride."
          >
            <MultiSelect
              label="Your Key ask"
        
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

        {step === 2 && (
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
            />
            {wantsBooth && (
              <Select
                label="Where would the booth go?"
                placeholder="Choose a spot"
                help="Guests must walk past it — the entrance works best."
                options={boothOptions}
                value={boothSpot}
                onChange={setBoothSpot}
              />
            )}
            <TextArea
              label="Add a note"
              optional
              value={offerNote}
              onChange={setOfferNote}
              placeholder="Anything else you can offer Grab?"
              help="A stage mention, a post to your followers, first call on your next event."
            />

            <Field
              label="Your email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="name@organizer.com"
              help="Grab replies here and in your chat."
            />
            <div>
              <p className="text-[12px] font-semibold text-ink-2">Proposal deck</p>
              <label
                className={cn(
                  "mt-1.5 flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed px-3 py-3 text-[12.5px] transition-colors",
                  file
                    ? "border-brand-line bg-brand-soft text-brand-dark"
                    : "border-line text-ink-3 hover:border-ink-4"
                )}
              >
                <Icon name={file ? "check-circle" : "paperclip"} size={16} />
                <span className="min-w-0 flex-1 truncate">
                  {file ? file.name : "Attach your proposal (PDF)"}
                </span>
                <span className="shrink-0 text-[11.5px] font-semibold text-brand-dark">
                  {file ? "Change" : "Browse"}
                </span>
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <span className="mt-1 block text-[11px] text-ink-4">
                The partnership team reads this alongside your answers.
              </span>
            </div>
          </StepCard>
        )}
      </div>

      <div className="sticky bottom-0 space-y-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="flex gap-2">
          {step > 0 && (
            <Button
              variant="secondary"
              size="lg"
              icon="arrow-left"
              onClick={() => setStep(step - 1)}
            >
              Back
            </Button>
          )}
          {isLast ? (
            <Button block size="lg" icon="send" disabled={!stepDone[2]} onClick={handleSubmit}>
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
              Continue
            </Button>
          )}
        </div>
        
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
}: {
  label: string;
  options: Option[];
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
  help?: string;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-semibold text-ink-2">{label}</span>
      <div className="relative mt-1.5">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "w-full appearance-none rounded-xl border border-line bg-surface py-2.5 pl-3 pr-9 text-sm outline-none transition-colors focus:border-brand",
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
      {help && <span className="mt-1 block text-[11px] text-ink-4">{help}</span>}
    </label>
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
}: {
  label: string;
  optional?: boolean;
  help?: string;
  placeholder: string;
  options: Option[];
  selected: string[];
  onToggle: (id: string) => void;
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
            open ? "border-brand" : "border-line",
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
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  optional?: boolean;
  help?: string;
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
        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
      />
      {help && <span className="mt-1 block text-[11px] text-ink-4">{help}</span>}
    </label>
  );
}
