import { useEffect, useRef, useState, type ReactNode } from "react";
import { useProposals } from "../context/proposalStore";
import type { Cadence, PartnerKind, Proposal } from "../types/proposal";
import { BOOTH_SPOTS, CADENCES, PARTNER_KINDS } from "../lib/partner";
import Icon, { type IconName } from "../components/Icon";
import { Button, Meter, ScreenHeader } from "../components/ui";
import { cn } from "../lib/cn";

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

const audienceOptions: Option[] = [
  { id: "students", label: "University students" },
  { id: "young", label: "Young professionals" },
  { id: "highschool", label: "High school students" },
  { id: "families", label: "Families" },
  { id: "tourists", label: "Tourists & visitors" },
  { id: "business", label: "Business & corporate" },
];

/** Grab sponsors in kind, so the ask is sized in promo codes. */
const codeOptions: { id: string; label: string; value: number }[] = [
  { id: "c1", label: "Up to 100", value: 100 },
  { id: "c2", label: "100 – 300", value: 250 },
  { id: "c3", label: "300 – 1,000", value: 600 },
  { id: "c4", label: "More than 1,000", value: 1500 },
];

const askOptions: Option[] = [
  { id: "pickup", label: "Pickup & drop-off point" },
  { id: "food", label: "Food delivery for guests" },
  { id: "prizes", label: "Vouchers as prizes" },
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

const cadenceOptions: Option[] = (Object.keys(CADENCES) as Cadence[]).map((id) => ({
  id,
  label: CADENCES[id].label,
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
  const [sizeId, setSizeId] = useState("");
  const [location, setLocation] = useState("");
  const [audienceIds, setAudienceIds] = useState<string[]>([]);
  const [codesId, setCodesId] = useState("");
  const [askIds, setAskIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<string[]>([]);
  const [boothSpot, setBoothSpot] = useState("");
  const [cadence, setCadence] = useState<Cadence | "">("");
  const [email, setEmail] = useState("");
  const [fileName, setFileName] = useState("");

  const wantsBooth = visibility.includes("booth");

  const stepDone = [
    kind !== "" && eventName.trim() !== "" && date !== "" && sizeId !== "" && location.trim() !== "",
    codesId !== "" && audienceIds.length > 0,
    visibility.length > 0 &&
      cadence !== "" &&
      (!wantsBooth || boothSpot !== "") &&
      fileName !== "" &&
      /\S+@\S+\.\S+/.test(email),
  ];

  const isLast = step === STEPS.length - 1;

  /** One tap to a realistic, complete proposal — for the demo walkthrough. */
  function fillSample() {
    setKind("career-fair");
    setEventName("Tech Startup Summit");
    setDate("2027-03-14");
    setSizeId("l");
    setLocation("Diamond Island Hall, Phnom Penh");
    setAudienceIds(["students", "young"]);
    setCodesId("c2");
    setAskIds(["pickup"]);
    setNote("");
    setVisibility(["booth", "logo", "banner"]);
    setBoothSpot("Entrance");
    setCadence("yearly");
    setEmail("team@summit.kh");
    setFileName("summit-deck.pdf");
    setStep(STEPS.length - 1);
  }

  function handleSubmit() {
    const codes = codeOptions.find((c) => c.id === codesId);
    const size = sizeOptions.find((s) => s.id === sizeId);
    const asks = [
      `${codes?.label ?? ""} promo codes for guests`,
      ...labelsOf(askOptions, askIds),
    ];

    const proposal: Proposal = {
      id: `p${Date.now()}`,
      eventName: eventName.trim(),
      partnerKind: (kind || "other") as PartnerKind,
      contactEmail: email.trim(),
      date,
      location: location.trim(),
      audienceType: labelsOf(audienceOptions, audienceIds).join(", "),
      audienceSize: size?.value ?? 0,
      keyAsk: [asks.join(", "), note.trim()].filter(Boolean).join(" — "),
      codesNeeded: codes?.value ?? 0,
      inReturn: labelsOf(visibilityOptions, visibility).join(", "),
      visibility,
      boothSpot: wantsBooth ? boothSpot : undefined,
      cadence: (cadence || "first") as Cadence,
      attachmentName: fileName || undefined,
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
        title="Partner with Grab"
        subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
        onBack={step > 0 ? () => setStep(step - 1) : undefined}
        right={
          <Button size="sm" variant="ghost" icon="sparkle" onClick={fillSample}>
            Sample
          </Button>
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
            blurb="Any event works — a fair, a shop opening, even a wedding."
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
            <Field label="Date" type="date" value={date} onChange={setDate} />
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
              label="Who will attend?"
              placeholder="Choose all that fit"
              help="Grab looks hardest at students and young adults — the riders who stay."
              options={audienceOptions}
              selected={audienceIds}
              onToggle={(id) => setAudienceIds(toggle(audienceIds, id))}
            />
            <Select
              label="How many promo codes?"
              placeholder="Choose a range"
              options={codeOptions}
              value={codesId}
              onChange={setCodesId}
            />
            <MultiSelect
              label="Anything else you need?"
              optional
              placeholder="Nothing else"
              options={askOptions}
              selected={askIds}
              onToggle={(id) => setAskIds(toggle(askIds, id))}
            />
            <Field
              label="Add a note"
              optional
              value={note}
              onChange={setNote}
              placeholder="One line is enough"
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
            <Select
              label="How often do you run events?"
              placeholder="Choose one"
              help="Grab prefers partners it can come back to."
              options={cadenceOptions}
              value={cadence}
              onChange={(id) => setCadence(id as Cadence)}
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
                  fileName
                    ? "border-brand-line bg-brand-soft text-brand-dark"
                    : "border-line text-ink-3 hover:border-ink-4"
                )}
              >
                <Icon name={fileName ? "check-circle" : "paperclip"} size={16} />
                <span className="min-w-0 flex-1 truncate">
                  {fileName || "Attach your proposal (PDF)"}
                </span>
                <span className="shrink-0 text-[11.5px] font-semibold text-brand-dark">
                  {fileName ? "Change" : "Browse"}
                </span>
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
                />
              </label>
              <span className="mt-1 block text-[11px] text-ink-4">
                Grab reads it automatically — whatever you already have is fine.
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
        <p className="text-center text-[11px] text-ink-4">
          Free to apply · Small events usually hear back the same day
        </p>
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
  blurb: string;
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
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-3">{blurb}</p>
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
