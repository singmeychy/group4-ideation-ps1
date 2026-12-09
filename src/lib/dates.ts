/**
 * Event dates. An event is one day or several, so every proposal carries a
 * start and an optional end, and the UI prints whichever reads shortest.
 */

const parse = (iso: string) => new Date(`${iso}T00:00:00`);

const day = (d: Date) => d.getDate();
const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "short" });
const year = (d: Date) => d.getFullYear();

/**
 * "14 Mar 2027" for one day, "14–16 Mar 2027" within a month,
 * "28 Feb – 2 Mar 2027" within a year, both years spelled out otherwise.
 */
export function formatDates(start: string, end?: string): string {
  if (!start) return "No date";
  const a = parse(start);
  const full = (d: Date) => `${day(d)} ${month(d)} ${year(d)}`;
  if (!end || end === start) return full(a);

  const b = parse(end);
  if (year(a) !== year(b)) return `${full(a)} – ${full(b)}`;
  if (month(a) !== month(b)) {
    return `${day(a)} ${month(a)} – ${day(b)} ${month(b)} ${year(b)}`;
  }
  return `${day(a)}–${day(b)} ${month(b)} ${year(b)}`;
}

/** Inclusive length in days; 1 for a single-day event. */
export function eventDays(start: string, end?: string): number {
  if (!start || !end || end === start) return 1;
  const diff = parse(end).getTime() - parse(start).getTime();
  return Math.max(1, Math.round(diff / 86_400_000) + 1);
}
