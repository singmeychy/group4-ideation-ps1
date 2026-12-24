import { api } from "@/shared/api/api";
import type { Message } from "@/types/message";

/** Every thread this account can see, oldest message first. */
export const fetchMessages = (): Promise<Message[]> => api("/messages");

export const postMessage = (threadId: string, text: string): Promise<Message> =>
  api(`/messages/${encodeURIComponent(threadId)}`, { method: "POST", body: { text } });
