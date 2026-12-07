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
    <div className="bg-white border-b px-6 py-3 flex items-center gap-3">
      <span className="font-bold text-[#00B14F] mr-4">Grab Event Partner Hub</span>
      {roles.map((r) => (
        <button
          key={r.id}
          onClick={() => onChange(r.id)}
          className={`px-4 py-2 rounded-lg text-sm border ${
            role === r.id
              ? "bg-[#00B14F] text-white border-[#00B14F]"
              : "bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          {r.label}
          <span className="ml-2 text-xs opacity-70">{r.tag}</span>
        </button>
      ))}
    </div>
  );
}