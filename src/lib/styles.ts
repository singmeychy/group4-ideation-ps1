/**
 * Shared class strings. Kept out of components/ui.tsx so that file only
 * exports components (fast refresh needs that).
 */

/** One look for every text box, select and number field in the portal. */
export const inputClass =
  "w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand disabled:bg-canvas disabled:text-ink-3";
