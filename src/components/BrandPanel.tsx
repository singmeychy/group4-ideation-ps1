import Icon from "./Icon";
import grabLogo from "../assets/grab-logo.svg";

/**
 * The left half of a wide sign-in screen: anchored brand lockup, a visual
 * product preview in the center, and a concise headline at the foot.
 * Below `lg` it drops away so a phone opens straight onto the form.
 */
export default function BrandPanel({
  badge = "Event Partner Portal",
  headline,
  points,
  variant = "organizer",
}: {
  badge?: string;
  headline: string;
  points: string[];
  variant?: "organizer" | "staff";
}) {
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden bg-gradient-to-br from-[#064e2b] via-[#007a38] to-[#00b14f] text-white lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12"
    >
      {/* Subtle dot-grid texture + ambient glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      />
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-black/25 blur-3xl" />

      {/* Top brand lockup */}
      <div className="relative flex items-center gap-3">
        <img
          src={grabLogo}
          alt=""
          className="h-[22px] w-auto shrink-0 brightness-0 invert"
        />
        <span className="h-4 w-px bg-white/25" />
        <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11.5px] font-medium tracking-wide text-white/95 backdrop-blur-sm">
          {badge}
        </span>
      </div>

      {/* Visual product mockup (minimal text, pure UI illustration) */}
      <div className="relative my-auto py-8">
        {variant === "staff" ? <StaffVisual /> : <OrganizerVisual />}
      </div>

      {/* Bottom headline & concise points */}
      <div className="relative max-w-[27rem]">
        <h2 className="text-[28px] font-semibold leading-[1.15] tracking-tight text-white xl:text-[32px]">
          {headline}
        </h2>
        <ul className="mt-4 space-y-2">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-2.5 text-[13.5px] text-white/90">
              <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-white/20 text-white">
                <Icon name="check" size={11} />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/** Visual partnership illustration centered around a handshake emblem. */
function OrganizerVisual() {
  return <HandshakeVisual leftLabel="Organizer" rightLabel="Grab" />;
}

/** Visual partnership illustration for the internal team console. */
function StaffVisual() {
  return <HandshakeVisual leftLabel="Partners" rightLabel="Grab Team" />;
}

function HandshakeVisual({
  leftLabel,
  rightLabel,
}: {
  leftLabel: string;
  rightLabel: string;
}) {
  return (
    <div className="relative mx-auto flex max-w-[24rem] items-center justify-center py-4">
      {/* Concentric rings framing the handshake */}
      <div className="relative grid h-64 w-64 place-items-center rounded-full border border-white/15 bg-white/[0.04]">
        <div className="grid h-48 w-48 place-items-center rounded-full border border-dashed border-white/25 bg-white/[0.06]">
          {/* Glowing frosted core medallion */}
          <div className="grid h-32 w-32 place-items-center rounded-full border border-white/30 bg-white/15 shadow-float backdrop-blur-md">
            <HandshakeArtwork />
          </div>
        </div>

        {/* Left & right partner nodes */}
        <div className="absolute -left-5 top-1/2 flex -translate-y-1/2 items-center gap-2 rounded-full border border-white/25 bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink shadow-float">
          <span className="h-2 w-2 rounded-full bg-brand" />
          {leftLabel}
        </div>
        <div className="absolute -right-5 top-1/2 flex -translate-y-1/2 items-center gap-2 rounded-full border border-white/25 bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink shadow-float">
          <span className="h-2 w-2 rounded-full bg-brand-dark" />
          {rightLabel}
        </div>

        {/* Top & bottom subtle accent icon chips */}
        <span className="absolute -top-3.5 left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-xl border border-white/25 bg-white/15 text-white shadow-soft backdrop-blur-md">
          <Icon name="ticket" size={15} />
        </span>
        <span className="absolute -bottom-3.5 left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-xl border border-white/25 bg-brand text-white shadow-soft">
          <Icon name="check" size={15} />
        </span>
      </div>
    </div>
  );
}

/** Crisp geometric handshake illustration for partnership branding. */
function HandshakeArtwork() {
  return (
    <svg
      width="74"
      height="74"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden
      className="text-white"
    >
      {/* Left cuff */}
      <path
        d="M6 25L14 17L20 23L12 31L6 25Z"
        fill="white"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Right cuff */}
      <path
        d="M58 25L50 17L44 23L52 31L58 25Z"
        fill="#a7f3c5"
        fillOpacity="0.3"
        stroke="#a7f3c5"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Right hand reaching left & clasping over */}
      <path
        d="M47 20C43 16.5 37.5 16.5 33.5 20L27 26.5C25.3 28.2 25.3 31 27 32.7C28.7 34.4 31.5 34.4 33.2 32.7L37.5 28.5"
        stroke="#a7f3c5"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Left hand extending into clasped fingers */}
      <path
        d="M17 20.5C21 17 26.5 17 30.5 20.5L45 34.5C46.7 36.2 46.7 39 45 40.7C43.3 42.4 40.5 42.4 38.8 40.7L33 35"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Stacked fingers beneath clasp */}
      <path
        d="M39 41L41.5 43.5C43.1 45.1 43.1 47.7 41.5 49.3C39.9 50.9 37.3 50.9 35.7 49.3L31 44.6"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35.5 49C33.9 50.6 31.3 50.6 29.7 49L25.5 44.8"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Left palm & thumb curve */}
      <path
        d="M15 28.5L21 34.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M21 35C22.7 33.3 25.5 33.3 27.2 35C28.9 36.7 28.9 39.5 27.2 41.2L24.5 43.9C22.8 45.6 20 45.6 18.3 43.9C16.6 42.2 16.6 39.4 18.3 37.7L21 35Z"
        fill="white"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Right palm lower edge */}
      <path
        d="M49 29L43.5 34.5"
        stroke="#a7f3c5"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
