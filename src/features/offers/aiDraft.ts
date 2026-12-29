import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/shared/api/api";
import { draftOfferMessage } from "@/features/proposals/proposalsApi";
import type { OfferTerms, Proposal } from "@/types/proposal";
import { askById } from "@/shared/domain/partner";

interface Draft {
  text: string;
  /** The offer the text was written for. */
  terms: string;
  /** The reviewer changed it by hand, so nothing may overwrite it unasked. */
  edited: boolean;
}

// Kept while the console is open, so reopening a proposal does not pay for
// the same draft twice. A new round of negotiation starts a new one.
const drafts = new Map<string, Draft>();
const running = new Map<string, Promise<string>>();

export function clearDrafts() {
  drafts.clear();
  running.clear();
}

function write(p: Proposal, terms: OfferTerms, key: string): Promise<string> {
  let job = running.get(key);
  if (!job) {
    job = draftOfferMessage(
      p.id,
      // The asks go in as words: the ids mean nothing to the model.
      { ...terms, asks: terms.asks.map((id) => askById(id)?.deliverable ?? id) }
    ).finally(() => running.delete(key));
    running.set(key, job);
  }
  return job;
}

/**
 * The counterproposal as Gemini wrote it. It follows the offer until the
 * reviewer types in it; after that only Regenerate replaces their words.
 */
export function useAiDraft(p: Proposal, terms: OfferTerms, enabled: boolean) {
  const id = `${p.id}:${p.offer?.round ?? 0}`;
  const termsKey = JSON.stringify(terms);
  const [, redraw] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const draft = drafts.get(id);
  const failed = error?.key === termsKey ? error.message : null;

  const run = useCallback(() => {
    const wanted = JSON.parse(termsKey) as OfferTerms;
    setBusy(true);
    setError(null);
    write(p, wanted, `${id}|${termsKey}`)
      .then((text) => {
        drafts.set(id, { text, terms: termsKey, edited: false });
      })
      .catch((err: unknown) =>
        setError({
          key: termsKey,
          message: err instanceof ApiError ? err.message : "The draft did not load.",
        })
      )
      .finally(() => {
        setBusy(false);
        redraw((n) => n + 1);
      });
  }, [p, id, termsKey]);

  const needed = enabled && !busy && !failed && (!draft || (!draft.edited && draft.terms !== termsKey));
  useEffect(() => {
    if (!needed) return;
    // Next tick, so a screen that closes at once never asks.
    const t = setTimeout(run, 0);
    return () => clearTimeout(t);
  }, [needed, run]);

  return {
    text: draft?.text ?? "",
    drafting: busy || needed,
    error: failed,
    stale: !!draft?.edited && draft.terms !== termsKey,
    regenerate: run,
    edit: (text: string) => {
      drafts.set(id, { text, terms: termsKey, edited: true });
      redraw((n) => n + 1);
    },
  };
}
