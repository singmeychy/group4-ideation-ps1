import pastEventsCsv from "./promo-v2.csv?raw";
import { AUDIENCES, CODE_TYPES, EVENT_TYPES, type Audience, type CodeType, type EventType, type PastEvent } from "./model";

const AUDIENCE_MAP: Record<string, string> = {
  university_students: "students",
  young_professionals: "young-pro",
  general_public: "mixed",
};

/** One CSV line, with "quoted, fields" and "" escapes. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

/** past_events.csv (SYNTHETIC, V2 percentage discounts only). */
export function parseHistory(csv: string): PastEvent[] {
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  const cols = splitCsvLine(head);
  return lines.map((line) => {
    const v = Object.fromEntries(splitCsvLine(line).map((x, i) => [cols[i], x]));
    const audience = v.audience.split(";").map((a) => AUDIENCE_MAP[a] ?? a);
    const bad = [
      ...audience.filter((a) => !(AUDIENCES as readonly string[]).includes(a)),
      ...((EVENT_TYPES as readonly string[]).includes(v.event_type) ? [] : [v.event_type]),
      ...((CODE_TYPES as readonly string[]).includes(v.code_type) ? [] : [v.code_type]),
    ];
    if (bad.length) throw new Error(`${v.event_id}: values that do not fit: ${bad.join(", ")}`);
    return {
      event_id: v.event_id,
      event_name: v.event_name,
      event_type: v.event_type as EventType,
      guests: Number(v.guests),
      audience: audience as Audience[],
      booth: v.booth === "true",
      code_type: v.code_type as CodeType,
      codes_issued: Number(v.codes_issued),
      codes_claimed: Number(v.codes_claimed),
      total_discount_cost: Number(v.total_discount_cost),
    };
  });
}

export const SYNTHETIC_HISTORY = parseHistory(pastEventsCsv);

/**
 * The sample events from the slides. Claimed / issued are chosen so each
 * event gives the use rate and $ per code shown in "How we calculate the
 * forecast" (67% $1.55, 62% $1.70, 70% $1.50).
 */
export const DIAGRAM_HISTORY: PastEvent[] = [
  { event_id: "S1", event_name: "RUPP Career Day", event_type: "career-fair", guests: 1500, audience: ["students"], booth: true, code_type: "pct50", codes_issued: 337, codes_claimed: 226, total_discount_cost: 350 },
  { event_id: "S2", event_name: "PP Job Expo", event_type: "career-fair", guests: 2500, audience: ["young-pro"], booth: true, code_type: "pct50", codes_issued: 664, codes_claimed: 412, total_discount_cost: 700 },
  { event_id: "S3", event_name: "Tech Talent Fair", event_type: "career-fair", guests: 800, audience: ["students"], booth: true, code_type: "pct50", codes_issued: 286, codes_claimed: 200, total_discount_cost: 300 },
  { event_id: "S4", event_name: "School open day", event_type: "school", guests: 250, audience: ["students"], booth: true, code_type: "pct50", codes_issued: 100, codes_claimed: 70, total_discount_cost: 112 },
  { event_id: "S5", event_name: "Music festival", event_type: "festival", guests: 6000, audience: ["mixed"], booth: false, code_type: "pct50", codes_issued: 900, codes_claimed: 360, total_discount_cost: 580 },
];

export interface FormState {
  event_name: string;
  contact_email: string;
  start_date: string;
  end_date: string;
  location: string;
  event_type: EventType | "";
  expected_guests: string;
  audience: Audience[];
  booth: "" | "yes" | "no";
  code_type: CodeType;
  key_ask: string;
  in_return: string;
  visibility: string;
  booth_spot: string;
  codes_requested: string;
  summary: string;
}

export const EMPTY_FORM: FormState = {
  event_name: "", contact_email: "", start_date: "", end_date: "", location: "",
  event_type: "", expected_guests: "", audience: [], booth: "", code_type: "pct50",
  key_ask: "", in_return: "", visibility: "", booth_spot: "", codes_requested: "", summary: "",
};

export const DIAGRAM_FORM: FormState = {
  event_name: "Campus Career Fair", contact_email: "organiser@example.com", start_date: "2026-03-20", end_date: "2026-03-21",
  location: "Main Hall, Phnom Penh", event_type: "career-fair", expected_guests: "1200", audience: ["students"], booth: "yes",
  code_type: "pct50", key_ask: "Promo codes for students to get to the fair", in_return: "Booth at the entrance, logo on posters, social post",
  visibility: "Grab booth at the main entrance; logo on all printed material", booth_spot: "entrance", codes_requested: "", summary: "",
};
