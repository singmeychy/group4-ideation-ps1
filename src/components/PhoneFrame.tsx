import type { ReactNode } from "react";

export default function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-full sm:h-auto sm:flex sm:justify-center sm:py-6">
      <div className="h-full bg-white flex flex-col overflow-hidden sm:w-[390px] sm:h-[780px] sm:rounded-[40px] sm:border-8 sm:border-gray-900 sm:shadow-xl">
        <div className="hidden sm:flex h-6 shrink-0 justify-center items-center">
          <div className="w-24 h-4 bg-gray-900 rounded-full" />
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}