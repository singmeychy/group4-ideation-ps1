import type { ReactNode } from "react";

export default function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-center py-6">
      <div className="w-[390px] h-[780px] rounded-[40px] border-8 border-gray-900 bg-white shadow-xl overflow-hidden flex flex-col">
        <div className="h-6 shrink-0 flex justify-center items-center">
          <div className="w-24 h-4 bg-gray-900 rounded-full" />
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}