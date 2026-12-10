import type { ReactNode } from "react";

/**
 * Phone mockup for the two in-app roles. On a narrow screen it drops the
 * bezel and fills the viewport, so the demo still works on a phone.
 *
 * It sits at the top of the stage and takes the height that is there, up to
 * a phone-sized cap: a fixed 760px plus padding was taller than a laptop
 * viewport, which pushed the home bar below the fold.
 */
export default function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-full sm:flex sm:items-start sm:justify-center sm:py-4">
      <div className="relative flex h-full flex-col overflow-hidden bg-surface sm:max-h-[760px] sm:w-[384px] sm:rounded-[44px] sm:border-[10px] sm:border-[#10231a] sm:shadow-float">
        <div className="hidden h-7 shrink-0 items-center justify-center bg-surface sm:flex">
          <div className="h-5 w-24 rounded-full bg-[#10231a]" />
        </div>
        <div className="scroll-quiet flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>
  );
}
