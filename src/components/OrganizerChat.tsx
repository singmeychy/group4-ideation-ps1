import ChatThread from "./ChatThread";

export default function OrganizerChat({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-full flex flex-col bg-gray-50">
      <div className="px-4 pt-2 pb-3 bg-white border-b flex items-center gap-2">
        <button onClick={onBack} className="text-[#00B14F] text-xl">
          ‹
        </button>
        <div>
          <h2 className="font-bold text-gray-900 leading-tight">Grab Partnership Team</h2>
          <p className="text-[10px] text-gray-500">Ask anything about event partnerships</p>
        </div>
      </div>
      <div className="px-4 py-4">
        <ChatThread proposalId="general" as="organizer" tall />
      </div>
    </div>
  );
}