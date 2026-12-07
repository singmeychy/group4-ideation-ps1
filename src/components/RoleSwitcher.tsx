export type Role = "organizer" | "staff" | "attendee";

const roles: { id: Role; label: string; tag: string }[] = [
  { id: "organizer", label: "Organizer", tag: "B2B · in-app" },
  { id: "staff", label: "Grab Staff", tag: "B2B · internal" },
  { id: "attendee", label: "Attendee", tag: "B2C · in-app" },
];

interface Props {
  role: Role;
  onChange: (role: Role) => void;
}

export default function RoleSwitcher({ role, onChange }: Props) {
  return (
    <div className="shrink-0 bg-white border-b px-3 sm:px-6 py-2 sm:py-3 flex items-center gap-2 overflow-x-auto">
      <span className="hidden sm:inline font-bold text-[#00B14F] mr-4 whitespace-nowrap">
        Grab Event Partner Hub
      </span>
      {roles.map((r) => (
        <button
          key={r.id}
          onClick={() => onChange(r.id)}
          className={`px-3 py-2 rounded-lg text-sm border whitespace-nowrap ${
            role === r.id
              ? "bg-[#00B14F] text-white border-[#00B14F]"
              : "bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          {r.label}
          <span className="hidden sm:inline ml-2 text-xs opacity-70">{r.tag}</span>
        </button>
      ))}
    </div>
  );
}