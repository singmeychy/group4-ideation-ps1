interface Props {
  onOpenEvents: () => void;
}

const apps = [
  { id: "transport", icon: "🛺", label: "Transport" },
  { id: "express", icon: "📦", label: "Express" },
  { id: "mart", icon: "🛒", label: "Mart" },
  { id: "nham24", icon: "🛵", label: "Nham24" },
  { id: "car", icon: "🚗", label: "Car" },
  { id: "food", icon: "🍳", label: "Food" },
  { id: "gonow", icon: "📍", label: "GoNow" },
  { id: "mall", icon: "🛍️", label: "Mall" },
  { id: "ridelater", icon: "📅", label: "Ride later" },
  { id: "events", icon: "🎪", label: "Partnership" }, // our mini app
];

const navItems = [
  { icon: "🏠", label: "Home", active: true },
  { icon: "🧭", label: "Moments" },
  { icon: "👛", label: "Payment" },
  { icon: "🕘", label: "Activity" },
  { icon: "💬", label: "Messages" },
];

export default function GrabHome({ onOpenEvents }: Props) {
  return (
    <div className="min-h-full bg-white flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-b from-[#00623a] to-[#00814a] px-4 pt-3 pb-4 flex items-center gap-2">
        <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white">
          ⛶
        </div>
        <div className="flex-1 bg-white rounded-full px-4 py-2 text-sm text-gray-400">
          🔍 Search places
        </div>
        <div className="w-9 h-9 rounded-full bg-yellow-400 flex items-center justify-center font-bold text-white">
          G
        </div>
        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center">
          👤
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 pt-4 pb-4">
        {/* Mini app grid */}
        <div className="grid grid-cols-5 gap-y-4 text-center">
          {apps.map((app) => {
            const isEvents = app.id === "events";
            return (
              <button
                key={app.id}
                onClick={isEvents ? onOpenEvents : undefined}
                className="flex flex-col items-center gap-1"
              >
                <div className="relative w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center text-2xl">
                  {app.icon}
                  {isEvents && (
                    <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[9px] font-bold px-1 rounded-full">
                      NEW
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-gray-700 leading-tight">
                  {app.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex justify-center gap-1 mt-3">
          <span className="w-5 h-1 rounded-full bg-gray-800" />
          <span className="w-1 h-1 rounded-full bg-gray-300" />
        </div>

        {/* Pay card */}
        <div className="mt-4 border rounded-2xl px-4 py-3 w-1/2">
          <p className="text-xs text-gray-500">View</p>
          <p className="font-bold text-gray-800">ABA PAY</p>
        </div>

        {/* Order Now banner */}
        <h2 className="mt-5 font-bold text-lg text-gray-900">Order Now</h2>
        <div className="mt-2 rounded-2xl bg-gradient-to-r from-[#006b3c] to-[#00a35a] text-white p-4 h-36 flex flex-col justify-center">
          <p className="text-sm">Up to</p>
          <p className="text-4xl font-extrabold text-yellow-300">50% OFF</p>
          <p className="text-xs opacity-90">on selected menu</p>
        </div>
      </div>

      {/* Bottom nav */}
      <div className="sticky bottom-0 bg-white border-t flex justify-around py-2">
        {navItems.map((n) => (
          <div
            key={n.label}
            className={`flex flex-col items-center text-[10px] ${
              n.active ? "text-[#00B14F] font-semibold" : "text-gray-500"
            }`}
          >
            <span className="text-lg">{n.icon}</span>
            {n.label}
          </div>
        ))}
      </div>
    </div>
  );
}