import { useState } from "react";
import { useProposals } from "../context/ProposalContext";
import type { Proposal } from "../types/proposal";

interface Props {
  onBack: () => void;
  onSubmitted: () => void;
}

const visibilityOptions = [
  { id: "booth", label: "Grab booth" },
  { id: "logo", label: "Logo" },
  { id: "banner", label: "Banner" },
  { id: "sticker", label: "Stickers" },
  { id: "announcement", label: "Stage announcement" },
  { id: "social", label: "Social media" },
];

const inputClass =
  "w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00B14F]";

export default function OrganizerForm({ onBack, onSubmitted }: Props) {
  const { dispatch } = useProposals();

  const [form, setForm] = useState({
    eventName: "",
    contactEmail: "",
    date: "",
    location: "",
    audienceType: "",
    audienceSize: "",
    keyAsk: "",
    inReturn: "",
  });
  const [visibility, setVisibility] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");

  function update(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleVisibility(id: string) {
    setVisibility((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
  }

  const isValid =
    form.eventName &&
    form.contactEmail &&
    form.date &&
    form.location &&
    form.audienceSize &&
    form.keyAsk &&
    form.inReturn;

  function handleSubmit() {
    const proposal: Proposal = {
      id: `p${Date.now()}`,
      eventName: form.eventName,
      contactEmail: form.contactEmail,
      date: form.date,
      location: form.location,
      audienceType: form.audienceType,
      audienceSize: Number(form.audienceSize),
      keyAsk: form.keyAsk,
      inReturn: form.inReturn,
      visibility,
      attachmentName: fileName || undefined,
      status: "new",
      isMine: true,
    };
    dispatch({ type: "add", proposal });
    onSubmitted();
  }

  return (
    <div className="min-h-full flex flex-col">
      <div className="px-4 pt-2 pb-3 border-b flex items-center gap-2">
        <button onClick={onBack} className="text-[#00B14F] text-xl">
          ‹
        </button>
        <h2 className="font-bold text-gray-900">Partner with Grab</h2>
      </div>

      <div className="flex-1 px-4 py-4 space-y-4">
        <div>
          <label className="text-xs text-gray-500">Event name</label>
          <input
            className={inputClass}
            value={form.eventName}
            onChange={(e) => update("eventName", e.target.value)}
            placeholder="Campus Career Fair"
          />
        </div>

        <div>
          <label className="text-xs text-gray-500">Contact</label>
          <input
            className={inputClass}
            type="email"
            value={form.contactEmail}
            onChange={(e) => update("contactEmail", e.target.value)}
            placeholder="name@organizer.com"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-500">Date</label>
            <input
              className={inputClass}
              type="date"
              value={form.date}
              onChange={(e) => update("date", e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs text-gray-500">Expected guests</label>
            <input
              className={inputClass}
              type="number"
              value={form.audienceSize}
              onChange={(e) => update("audienceSize", e.target.value)}
              placeholder="500"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500">Location</label>
          <input
            className={inputClass}
            value={form.location}
            onChange={(e) => update("location", e.target.value)}
            placeholder="Phnom Penh, venue name"
          />
        </div>

        <div>
          <label className="text-xs text-gray-500">Who will attend?</label>
          <input
            className={inputClass}
            value={form.audienceType}
            onChange={(e) => update("audienceType", e.target.value)}
            placeholder="University students (18-30)"
          />
        </div>

        <div>
          <label className="text-xs text-gray-500">What you ask from Grab</label>
          <input
            className={inputClass}
            value={form.keyAsk}
            onChange={(e) => update("keyAsk", e.target.value)}
            placeholder="Promo codes for attendees"
          />
        </div>

        <div>
          <label className="text-xs text-gray-500">What Grab gets in return</label>
          <input
            className={inputClass}
            value={form.inReturn}
            onChange={(e) => update("inReturn", e.target.value)}
            placeholder="Booth + logo on banners"
          />
        </div>

        <div>
          <label className="text-xs text-gray-500">Grab visibility at your event</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {visibilityOptions.map((opt) => {
              const selected = visibility.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleVisibility(opt.id)}
                  className={`px-3 py-1 rounded-full text-xs border ${
                    selected
                      ? "bg-[#00B14F] text-white border-[#00B14F]"
                      : "bg-white text-gray-600"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500">Proposal (optional)</label>
          <label className="mt-1 flex items-center gap-2 border border-dashed rounded-lg px-3 py-3 text-sm text-gray-600 cursor-pointer">
            📎 {fileName || "Attach proposal PDF"}
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
            />
          </label>
        </div>
      </div>

      <div className="sticky bottom-0 bg-white border-t p-4">
        <button
          onClick={handleSubmit}
          disabled={!isValid}
          className="w-full py-3 rounded-xl font-semibold text-white bg-[#00B14F] disabled:bg-gray-300"
        >
          Submit proposal
        </button>
      </div>
    </div>
  );
}