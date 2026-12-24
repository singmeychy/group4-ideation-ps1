import Icon from "@/shared/ui/Icon";
import grabLogo from "@/assets/grab-logo.svg";

/**
 * The left half of a wide sign-in screen: Grab-green brand canvas with a
 * custom flat-vector partnership scene blended directly into the background,
 * anchored by the Grab logo above and value points below.
 */
export default function BrandPanel({
  badge = "Event Partner Portal",
  headline,
  points,
}: {
  badge?: string;
  headline: string;
  points: string[];
}) {
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden bg-gradient-to-br from-[#005a2b] via-[#009444] to-[#00b14f] text-white lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12"
    >
      {/* Ambient lighting + subtle dot texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      />
      <div className="pointer-events-none absolute -right-20 -top-24 h-96 w-96 rounded-full bg-[#4ade80]/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#003b1c]/45 blur-3xl" />

      {/* Top brand lockup */}
      <div className="relative flex items-center gap-3">
        <img
          src={grabLogo}
          alt=""
          className="h-[22px] w-auto shrink-0 brightness-0 invert"
        />
        <span className="h-4 w-px bg-white/30" />
        <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[11.5px] font-medium tracking-wide text-white backdrop-blur-sm">
          {badge}
        </span>
      </div>

      {/* Seamless flat-vector partnership scene blended into the green canvas */}
      <div className="relative my-auto flex items-center justify-center py-4">
        <PartnershipScene />
      </div>

      {/* Bottom headline & concise points */}
      <div className="relative max-w-[28rem]">
        <h2 className="text-[28px] font-semibold leading-[1.15] tracking-tight text-white xl:text-[32px]">
          {headline}
        </h2>
        <ul className="mt-4 space-y-2.5">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-2.5 text-[13.5px] font-medium text-white/95">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20 text-white ring-1 ring-white/25">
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

/**
 * Flat-vector illustration styled directly for the Grab-green canvas:
 * translucent skyline & clouds, a sleek Grab-mint vehicle, and an organizer
 * meeting a Grab representative in front.
 */
function PartnershipScene() {
  return (
    <div className="relative w-full max-w-[31rem] xl:max-w-[34rem]">
      {/* Soft radial backlight behind the scene */}
      <div className="pointer-events-none absolute inset-x-10 top-6 bottom-8 rounded-full bg-[#7cf5a8]/20 blur-3xl" />

      <svg
        viewBox="0 0 640 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative h-auto w-full select-none"
      >
        <defs>
          <linearGradient id="carBody" x1="250" y1="175" x2="600" y2="310" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#dcfce7" />
            <stop offset="100%" stopColor="#86efac" />
          </linearGradient>
          <linearGradient id="carTop" x1="295" y1="158" x2="515" y2="230" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#bbf7d0" />
          </linearGradient>
          <linearGradient id="skyFade" x1="320" y1="30" x2="320" y2="282" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id="groundFade" x1="320" y1="295" x2="320" y2="410" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#043f20" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#043f20" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Soft clouds blended into the green sky */}
        <path
          d="M78 44h68c3 0 5-2 4-5-3-7-10-11-18-11-2 0-4 0-6 1-4-9-13-15-24-15-13 0-23 9-25 21-6 0-11 4-11 9h12z"
          fill="white"
          fillOpacity="0.16"
        />
        <path
          d="M446 96h94c4 0 6-3 4-6-4-7-12-12-21-12-3 0-6 1-9 2-4-11-15-18-27-18-14 0-26 10-29 23-7 1-12 5-12 11z"
          fill="white"
          fillOpacity="0.15"
        />

        {/* Translucent city skyline & trees */}
        <g fill="url(#skyFade)">
          <rect x="48" y="132" width="74" height="150" rx="4" />
          <rect x="60" y="148" width="50" height="6" rx="2" fill="white" fillOpacity="0.22" />
          <rect x="60" y="164" width="50" height="6" rx="2" fill="white" fillOpacity="0.22" />
          <rect x="60" y="180" width="50" height="6" rx="2" fill="white" fillOpacity="0.22" />
          <rect x="60" y="196" width="50" height="6" rx="2" fill="white" fillOpacity="0.22" />
          <rect x="65" y="122" width="40" height="10" rx="2" />
          <rect x="130" y="184" width="68" height="98" rx="4" />
          <rect x="250" y="110" width="48" height="172" rx="4" />
          <path d="M250 110c0-18 11-30 24-30s24 12 24 30h-48z" />
          <rect x="271" y="64" width="6" height="16" rx="3" />
          <circle cx="274" cy="142" r="13" fill="white" fillOpacity="0.24" />
          <rect x="308" y="156" width="58" height="126" rx="4" />
        </g>

        {/* Subtle trees */}
        <g fill="white" fillOpacity="0.18">
          <ellipse cx="26" cy="218" rx="13" ry="20" />
          <rect x="24" y="234" width="4" height="48" rx="2" />
          <ellipse cx="122" cy="230" rx="11" ry="16" />
          <rect x="120" y="242" width="4" height="40" rx="2" />
          <path d="M40 282c0-11 9-19 20-19 9 0 17 6 19 15 5-3 12-2 16 2 2 1 3 2 3 2H40z" />
        </g>

        {/* Ground shadows blended into green */}
        <ellipse cx="400" cy="342" rx="220" ry="34" fill="url(#groundFade)" />
        <ellipse cx="155" cy="382" rx="95" ry="15" fill="#043f20" fillOpacity="0.24" />
        <ellipse cx="320" cy="388" rx="76" ry="14" fill="#043f20" fillOpacity="0.24" />

        {/* Sleek SUV / Crossover (Grab Ride) */}
        <g>
          <path d="M240 190c4 0 16 0 18 4l10 64-34 2c-2-28 0-54 6-70z" fill="#fb7185" />
          <path
            d="M252 188c24-18 78-28 148-28 56 0 106 14 148 42l44 14c13 4 20 16 20 32v46c0 8-6 14-14 14H244c-8 0-14-6-14-14v-40l22-66z"
            fill="url(#carBody)"
          />
          <path
            d="M268 178c28-11 74-18 132-18 50 0 98 12 138 38H264l4-20z"
            fill="url(#carTop)"
          />
          <path d="M354 175h92c32 0 58 11 82 35l10 10H348l6-45z" fill="#0b3d24" />
          <path d="M344 176l-60 6-16 38h70l6-44z" fill="#0b3d24" />
          <path d="M446 175l18 45" stroke="#dcfce7" strokeWidth="5" strokeLinecap="round" />
          <path d="M346 226v66" stroke="#166534" strokeOpacity="0.22" strokeWidth="2.5" />
          <rect x="364" y="234" width="18" height="4" rx="2" fill="#0b3d24" fillOpacity="0.45" />
          <path d="M516 238l36 8 56-6c3 0 4 2 4 6v14l-26 10h-54l-16-32z" fill="white" fillOpacity="0.95" />
          <path d="M546 248l56-4-12 20h-36l-8-16z" fill="#0b3d24" fillOpacity="0.72" />
          <path
            d="M228 292h386v12c0 6-5 10-11 10H239c-6 0-11-4-11-10v-12z"
            fill="#093820"
          />
          <path d="M470 286h86l12 28H458l12-28z" fill="#072c19" />
          <g>
            <circle cx="298" cy="306" r="36" fill="#093820" />
            <circle cx="298" cy="306" r="21" fill="#f0fdf4" />
            <circle cx="298" cy="306" r="8" fill="#86efac" />
          </g>
          <g>
            <circle cx="502" cy="306" r="36" fill="#093820" />
            <circle cx="502" cy="306" r="21" fill="#f0fdf4" />
            <circle cx="502" cy="306" r="8" fill="#86efac" />
          </g>
        </g>

        {/* Left Person: Event Organizer walking in with briefcase */}
        <g>
          {/* Briefcase */}
          <rect
            x="88"
            y="214"
            width="86"
            height="62"
            rx="8"
            transform="rotate(7 132 244)"
            fill="#b46b44"
          />
          <rect
            x="116"
            y="204"
            width="32"
            height="12"
            rx="5"
            transform="rotate(7 132 244)"
            stroke="#8c4e2d"
            strokeWidth="4"
          />
          {/* Back leg */}
          <path d="M130 236l24 6-38 70-32 36-16-14 32-38 30-60z" fill="#5a4536" />
          <path d="M68 332l17 15-8 21c-2 5-8 6-12 2l-11-12c-4-5-3-12 2-16l12-10z" fill="#2c241e" />
          {/* Front leg */}
          <path d="M144 236h34l2 132h-24l-12-132z" fill="#6e5442" />
          <path d="M155 365h27l21 11c5 3 3 9-3 9h-42c-5 0-8-4-6-9l3-11z" fill="#2c241e" />
          {/* Neck */}
          <rect x="150" y="86" width="16" height="28" rx="6" fill="#e2a878" />
          {/* Torso (tailored white sweater/shirt) */}
          <path
            d="M145 107c-18 4-30 20-32 45l5 88h60v-106c0-16-6-26-14-28l-19 1z"
            fill="#ffffff"
          />
          {/* Crisp collar & gold tie */}
          <path d="M148 106l12 11 8-11-9 5-11-5z" fill="#dcfce7" />
          <path d="M159 111h6l2 5-3 4h-4l-3-4 2-5z" fill="#eab308" />
          <path d="M159 119h6l5 56-5 9-5-9-1-56z" fill="#facc15" />
          {/* Near sleeve blended into torso with subtle fold */}
          <path
            d="M138 122c10-2 19 4 25 16l14 28c3 5 8 8 15 8h36v16h-40c-11 0-21-6-27-16l-24-32c-5-7-4-18 1-20z"
            fill="#ffffff"
          />
          <path
            d="M137 142l24 32c6 10 16 16 27 16h40"
            stroke="#cbd5e1"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Cuff */}
          <rect x="223" y="174" width="5" height="16" rx="2" fill="#e2e8f0" />
          {/* Head & hair */}
          <ellipse cx="161" cy="74" rx="17" ry="21" fill="#e2a878" />
          <path
            d="M142 74c-2-18 11-30 27-29 9 1 14 6 15 10-7-1-14 2-18 8-4 6-10 8-16 8-2 5-6 8-8 3z"
            fill="#2b2623"
          />
          <circle cx="149" cy="77" r="4" fill="#e2a878" />
        </g>

        {/* Right Person: Grab Representative */}
        <g>
          {/* Far reaching arm (behind blazer chest so it emerges cleanly from left shoulder) */}
          <path
            d="M306 116c7 2 10 10 6 19l-14 28c-5 10-14 16-25 16h-22v15h26c14 0 26-8 32-20l14-28c4-9-2-27-17-30z"
            fill="#093040"
          />
          <rect x="250" y="179" width="4" height="15" rx="2" fill="#ffffff" />
          {/* Back leg */}
          <path d="M302 228h24l-4 134h-22l2-134z" fill="#0e4f66" />
          <path d="M300 359h23l2 11c1 4-2 7-6 7h-37c-6 0-8-6-3-9l21-9z" fill="#091512" />
          {/* Front leg */}
          <path d="M328 228h28l4 142h-26l-6-142z" fill="#11627e" />
          <path d="M334 367h26l3 11c1 4-2 7-6 7h-39c-6 0-8-6-3-9l19-9z" fill="#091512" />
          {/* Neck */}
          <rect x="315" y="84" width="18" height="28" rx="6" fill="#e2a878" />
          {/* Blazer torso with clean rounded shoulders */}
          <path
            d="M313 106c-14 2-20 13-20 30l4 96h66l1-94c0-19-12-31-29-33l-22 1z"
            fill="#0b3b4e"
          />
          {/* Tailored V-neck shirt & centered tie */}
          <path d="M311 106l13 5 11-5-11 72-13-72z" fill="#ffffff" />
          <path d="M320 110h6l1 4-3 3h-2l-3-3 1-4z" fill="#1e293b" />
          <path d="M321 116h4l3 46-4 10-4-10 1-46z" fill="#1e293b" />
          {/* Near side arm tucked smoothly inside right shoulder curve */}
          <path
            d="M342 120c11 2 18 12 20 28l7 82-19 2-8-82c-1-13-5-26 0-30z"
            fill="#11556e"
          />
          <path d="M351 230l17-1 4 15c1 4-4 8-8 5l-10-8-3-11z" fill="#e2a878" />
          {/* Head & hair */}
          <ellipse cx="324" cy="72" rx="17" ry="21" fill="#e2a878" />
          <path
            d="M305 60c4-14 20-19 33-14 10 5 13 18 9 30-2 6-7 11-12 12l-2-12c-3-6-10-8-17-8-6 0-10-3-11-8z"
            fill="#2b2623"
          />
          <circle cx="336" cy="75" r="4" fill="#e2a878" />
        </g>

        {/* Centered, symmetric handshake clasp */}
        <g>
          <path
            d="M227 174h14c5 0 9 3 9 8s-4 8-9 8h-14v-16z"
            fill="#e2a878"
          />
          <path
            d="M251 174h-11c-4 0-8 3-8 7l1 8c1 3 4 5 8 5h10v-20z"
            fill="#d99b6c"
          />
          <path
            d="M233 174c3-4 9-4 12 0l3 3h-16l1-3z"
            fill="#e2a878"
          />
          <rect x="234" y="187" width="11" height="3" rx="1.5" fill="#c7885a" />
          <rect x="236" y="190.5" width="9" height="2.8" rx="1.4" fill="#c7885a" />
        </g>
      </svg>
    </div>
  );
}
