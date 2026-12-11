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

/** ISO date `days` after (or before, if negative) the given one. */
export function addDays(isoDate: string, days: number): string {
  const d = parse(isoDate);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Today's ISO date, plus or minus some days — keeps demo data current. */
export function isoFromToday(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "3 Jan 2027" for a timestamp. */
export const formatDay = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** True once the event's last day is behind us. */
export const eventOver = (start: string, end?: string) =>
  parse(end || start).getTime() < new Date(new Date().toDateString()).getTime();

const today = () => new Date(new Date().toDateString());

/** Whole days from today to the event's first day; negative once it began. */
export const daysUntil = (start: string) =>
  Math.round((parse(start).getTime() - today().getTime()) / 86_400_000);

export type Countdown = { label: string; tone: "soon" | "later" | "past" };

/** "In 12 days", "Tomorrow", "Today", "Happening now" or "Ended". */
export function countdown(start: string, end?: string): Countdown {
  if (!start) return { label: "No date", tone: "later" };
  if (eventOver(start, end)) return { label: "Ended", tone: "past" };
  const n = daysUntil(start);
  if (n < 0) return { label: "Happening now", tone: "soon" };
  if (n === 0) return { label: "Today", tone: "soon" };
  if (n === 1) return { label: "Tomorrow", tone: "soon" };
  return { label: `In ${n} days`, tone: n <= 14 ? "soon" : "later" };
}
