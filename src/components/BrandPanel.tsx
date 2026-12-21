import Icon from "./Icon";
import grabLogo from "../assets/grab-logo.svg";

/**
 * The left half of a wide sign-in screen: the mark, a line saying what is
 * behind the door, and the three things you can do once you are through.
 *
 * It carries no controls on purpose — anything clickable here would compete
 * with the form, which is the only thing anyone came to this screen to do.
 * Below `lg` it is not rendered at all: a phone has no room for scene-setting
 * and the card becomes the screen.
 *
 * Both doors share it so the organizer's portal and the team's console are
 * recognisably the same product, with only the words differing.
 */
export default function BrandPanel({
  headline,
  points,
}: {
  headline: string;
  points: string[];
}) {
  return (
    <aside
      aria-hidden
      className="relative hidden overflow-hidden bg-brand lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12"
    >
      {/*
        Grab's green, lit rather than flat: one light above, and a darker
        wash at the foot so the headline and the three points keep their
        contrast where they actually sit.
      */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-brand-deep/70 to-transparent" />

      {/* The mark itself, at the size of a logo on a door rather than a
          favicon in a corner: it is the only picture this panel needs. */}
      <div className="relative grid flex-1 place-items-center py-8">
        <img
          src={grabLogo}
          alt=""
          className="w-full max-w-[15rem] brightness-0 invert xl:max-w-[17rem]"
        />
      </div>

      <div className="relative max-w-[26rem]">
        <h2 className="text-[26px] font-semibold leading-tight text-white xl:text-[30px]">
          {headline}
        </h2>
        <ul className="mt-5 space-y-2.5">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-2.5 text-[13.5px] text-white/85">
              <span className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-white/20 text-white">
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
