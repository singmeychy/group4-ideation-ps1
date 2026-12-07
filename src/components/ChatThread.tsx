import { useEffect, useRef, useState } from "react";
import { useProposals } from "../context/ProposalContext";
import type { Sender } from "../types/message";

interface Props {
  proposalId: string;
  as: Sender;
  tall?: boolean;
}

export default function ChatThread({ proposalId, as, tall }: Props) {
  const { messages, dispatch } = useProposals();
  const [text, setText] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  const thread = messages.filter((m) => m.proposalId === proposalId);
  const otherParty = as === "organizer" ? "Grab Partnership Team" : "Organizer";

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [thread.length]);

  function send() {
    const trimmed = text.trim();
    if (!trimmed) return;
    dispatch({ type: "sendMessage", proposalId, from: as, text: trimmed });
    setText("");
  }

  return (
    <div className="bg-white rounded-xl border">
      <div className="px-4 py-2 border-b">
        <p className="text-sm font-semibold text-gray-800">💬 {otherParty}</p>
      </div>

      <div
        ref={boxRef}
        className={`${tall ? "h-[440px]" : "h-64"} overflow-y-auto px-3 py-3 space-y-2 bg-gray-50`}
      >
        {thread.length === 0 && (
          <p className="text-xs text-gray-400 text-center mt-6">
            No messages yet. Say hello!
          </p>
        )}
        {thread.map((m) => {
          const mine = m.from === as;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                  mine
                    ? "bg-[#00B14F] text-white rounded-br-sm"
                    : "bg-white border text-gray-800 rounded-bl-sm"
                }`}
              >
                <p>{m.text}</p>
                <p className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-gray-400"}`}>
                  {new Date(m.time).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-2 border-t flex gap-2">
        <input
          className="flex-1 border rounded-full px-3 py-2 text-sm outline-none focus:border-[#00B14F]"
          placeholder="Type a message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          className="px-4 rounded-full bg-[#00B14F] text-white text-sm font-semibold disabled:bg-gray-300"
        >
          Send
        </button>
      </div>
    </div>
  );
}