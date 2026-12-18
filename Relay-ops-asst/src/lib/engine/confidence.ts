import { LOW_CONFIDENCE_THRESHOLD, type FactCheck, type FactEvidence, type FactKind } from "@/lib/db/schema";

/**
 * Fact confidence. Before a write runs, the concrete facts in its payload (who it goes to, which date,
 * how much, which issue) are checked against everything Relay has actually seen during the task: the
 * owner's request, the results of the reads it performed, and retained memory. A fact that appears
 * nowhere is one the model may have invented, so it scores low.
 *
 * No model call is involved. The scores are deterministic and the reasons are plain language, so a
 * reviewer can see at a glance which part of a proposal is grounded and which is a guess.
 */

export type Evidence = {
  /** The owner's request text (and any reviewer feedback). */
  request: string;
  /** Full text of tool results read during this task. */
  results: string[];
  /** Retained memories that were in the model's context. */
  memories: string[];
};

export type ExtractedFact = { field: string; value: string; kind: FactKind };

// Fields whose whole value is a recipient or target rather than free text.
const RECIPIENT_FIELDS = new Set(["to", "cc", "bcc", "recipient", "recipients", "to_emails", "attendees", "email", "user", "user_id", "assignee", "assignee_id"]);
const DESTINATION_FIELDS = new Set(["channel", "channel_id", "channel_name", "thread_ts", "issueKey", "issue_key", "pageId", "page_id", "parent_id", "calendar_id", "calendarId", "folder_id", "file_id", "fileId", "meeting_id", "project_key", "projectKey", "spaceKey", "space_key", "cloudId"]);
const DATE_FIELDS = new Set(["start", "end", "start_time", "end_time", "startTime", "endTime", "date", "due", "due_date", "dueDate", "when", "scheduled_for", "post_at", "send_at"]);

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const CHANNEL_RE = /(?<![\w/])#[a-z0-9][\w-]{1,40}/gi;
const ISO_DATE_RE = /\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/g;
const LONG_DATE_RE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(?:\s+\d{4})?\b/gi;
const TIME_RE = /\b(?:[01]?\d|2[0-3]):[0-5]\d\s*(?:am|pm)?\b/gi;
const MONEY_RE = /(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:usd|eur|gbp|dollars?|euros?|pounds?)\b)/gi;
const ISSUE_RE = /\b[A-Z][A-Z0-9]{1,9}-\d{1,6}\b/g;
const URL_RE = /https?:\/\/[^\s)>\]"']+/gi;

const MAX_FACTS = 10;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTHS_LONG = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function strings(v: unknown): string[] {
  if (typeof v === "string") return v.trim() ? [v.trim()] : [];
  if (typeof v === "number") return [String(v)];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const out: string[] = [];
    for (const k of ["email", "address", "id", "name", "dateTime", "date"]) if (typeof o[k] === "string") out.push(String(o[k]));
    return out;
  }
  return [];
}

function matches(re: RegExp, text: string): string[] {
  re.lastIndex = 0;
  return Array.from(text.matchAll(re)).map((m) => m[0]);
}

/** Pull the checkable facts out of a tool call's input. Whole-field recipients first, then facts embedded in text. */
export function extractFacts(input: Record<string, unknown>): ExtractedFact[] {
  const facts: ExtractedFact[] = [];
  const seen = new Set<string>();
  const add = (field: string, value: string, kind: FactKind) => {
    const key = `${kind}:${value.toLowerCase()}`;
    if (seen.has(key) || facts.length >= MAX_FACTS) return;
    seen.add(key);
    facts.push({ field, value, kind });
  };

  for (const [field, raw] of Object.entries(input)) {
    const values = strings(raw);
    if (values.length === 0) continue;
    if (RECIPIENT_FIELDS.has(field)) {
      for (const v of values) {
        const emails = matches(EMAIL_RE, v);
        if (emails.length) emails.forEach((e) => add(field, e, "recipient"));
        else add(field, v, "recipient");
      }
      continue;
    }
    if (DESTINATION_FIELDS.has(field)) {
      for (const v of values) add(field, v, "destination");
      continue;
    }
    if (DATE_FIELDS.has(field)) {
      for (const v of values) add(field, v, "date");
      continue;
    }
  }

  // Facts embedded in free text (subject, body, description, comment...).
  for (const [field, raw] of Object.entries(input)) {
    if (RECIPIENT_FIELDS.has(field) || DESTINATION_FIELDS.has(field) || DATE_FIELDS.has(field)) continue;
    for (const v of strings(raw)) {
      if (v.length > 20_000) continue;
      matches(EMAIL_RE, v).forEach((m) => add(field, m, "recipient"));
      matches(CHANNEL_RE, v).forEach((m) => add(field, m, "destination"));
      matches(URL_RE, v).forEach((m) => add(field, m.replace(/[.,;:]+$/, ""), "url"));
      matches(MONEY_RE, v).forEach((m) => add(field, m.trim(), "amount"));
      matches(ISO_DATE_RE, v).forEach((m) => add(field, m, "date"));
      matches(LONG_DATE_RE, v).forEach((m) => add(field, m, "date"));
      matches(ISSUE_RE, v).forEach((m) => add(field, m, "identifier"));
      // Clock times only count when the text does not already carry a fuller date; they are too common otherwise.
      if (!ISO_DATE_RE.test(v) && !LONG_DATE_RE.test(v)) matches(TIME_RE, v).forEach((m) => add(field, m, "date"));
      ISO_DATE_RE.lastIndex = 0;
      LONG_DATE_RE.lastIndex = 0;
    }
  }
  return facts;
}

function norm(s: string) {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Loose variants of a value that still count as the same fact appearing in text. */
function variants(fact: ExtractedFact): string[] {
  const v = norm(fact.value);
  const out = new Set<string>([v]);
  if (fact.kind === "date") {
    // 2026-12-20T15:00:00Z → 2026-12-20, "dec 20", "december 20", "20 dec", "12/20"; "Dec 20, 2026" → "dec 20"
    const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[t ](\d{2}):(\d{2}))?/);
    if (iso) {
      out.add(iso[0].slice(0, 10));
      const month = Number(iso[2]) - 1;
      const day = Number(iso[3]);
      if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
        out.add(`${MONTHS[month]} ${day}`);
        out.add(`${MONTHS_LONG[month]} ${day}`);
        out.add(`${day} ${MONTHS[month]}`);
        out.add(`${day} ${MONTHS_LONG[month]}`);
        out.add(`${Number(iso[2])}/${day}`);
      }
      if (iso[4]) {
        const h = Number(iso[4]);
        const m = iso[5];
        const h12 = h % 12 === 0 ? 12 : h % 12;
        const ampm = h < 12 ? "am" : "pm";
        out.add(`${iso[4]}:${m}`);
        out.add(`${h12}:${m} ${ampm}`);
        out.add(`${h12}:${m}${ampm}`);
        if (m === "00") {
          out.add(`${h12} ${ampm}`);
          out.add(`${h12}${ampm}`);
        }
      }
    }
    out.add(v.replace(/,?\s+\d{4}$/, ""));
    out.add(v.replace(/(\d)(st|nd|rd|th)\b/g, "$1"));
  }
  if (fact.kind === "amount") {
    out.add(v.replace(/[$€£\s]/g, "").replace(/,/g, ""));
    const n = v.replace(/[^\d.]/g, "");
    if (n) out.add(n);
  }
  if (fact.kind === "destination") out.add(v.replace(/^#/, ""));
  if (fact.kind === "url") {
    try {
      const u = new URL(fact.value);
      out.add(norm(u.host + u.pathname).replace(/\/$/, ""));
    } catch {
      /* not a parseable url; the raw value is enough */
    }
  }
  return Array.from(out).filter((x) => x.length >= 2);
}

function found(hay: string, needles: string[]) {
  return needles.some((n) => hay.includes(n));
}

type Hit = { evidence: FactEvidence; confidence: number; note: string };

function score(fact: ExtractedFact, ev: Evidence): Hit {
  const needles = variants(fact);
  const request = norm(ev.request);
  const results = ev.results.map(norm);
  const memories = ev.memories.map(norm);

  if (found(request, needles)) return { evidence: "request", confidence: 96, note: "stated in your request" };
  if (results.some((r) => found(r, needles))) return { evidence: "tool_result", confidence: 86, note: "found in what Relay read during this task" };
  if (memories.some((m) => found(m, needles))) return { evidence: "memory", confidence: 72, note: "matches retained memory, not anything read in this task" };

  // Partial matches: the person or domain is known even if the exact address is not.
  if (fact.kind === "recipient" && fact.value.includes("@")) {
    const [local, domain] = fact.value.toLowerCase().split("@");
    const everything = [request, ...results, ...memories].join("\n");
    const localKnown = local.length >= 3 && everything.includes(local.replace(/[._-]/g, " ")) || everything.includes(local);
    const domainKnown = everything.includes(domain);
    if (localKnown && domainKnown) return { evidence: "partial", confidence: 62, note: "the name and the domain both appear in what Relay read, but never this exact address" };
    if (domainKnown) return { evidence: "partial", confidence: 48, note: `only the domain ${domain} appears in what Relay read` };
    if (localKnown) return { evidence: "partial", confidence: 44, note: "the name appears in what Relay read, but not this address" };
  }

  switch (fact.kind) {
    case "recipient":
      return { evidence: "none", confidence: 30, note: "this recipient does not appear in your request or in anything Relay read" };
    case "destination":
      return { evidence: "none", confidence: 38, note: "this destination does not appear in your request or in anything Relay read" };
    case "amount":
      return { evidence: "none", confidence: 28, note: "this amount does not appear in anything Relay read; it may be computed or guessed" };
    case "date":
      return { evidence: "none", confidence: 45, note: "this date or time does not appear in anything Relay read" };
    case "identifier":
      return { evidence: "none", confidence: 40, note: "this identifier does not appear in anything Relay read" };
    case "url":
      return { evidence: "none", confidence: 50, note: "this link does not appear in anything Relay read" };
  }
}

/** Check every extracted fact against the evidence. Lowest confidence first. */
export function checkFacts(input: Record<string, unknown>, ev: Evidence): FactCheck[] {
  return extractFacts(input)
    .map((f): FactCheck => ({ ...f, ...score(f, ev) }))
    .sort((a, b) => a.confidence - b.confidence);
}

export function lowestFact(checks: FactCheck[]): FactCheck | null {
  return checks.length ? checks[0] : null;
}

export function isLowConfidence(checks: FactCheck[], threshold = LOW_CONFIDENCE_THRESHOLD) {
  return checks.some((c) => c.confidence < threshold);
}

/** Overall confidence for a proposal: the weakest fact, or high when there was nothing concrete to check. */
export function overallConfidence(checks: FactCheck[]) {
  if (checks.length === 0) return 90;
  return checks[0].confidence;
}

export const FACT_KIND_LABEL: Record<FactKind, string> = {
  recipient: "Recipient",
  destination: "Destination",
  date: "Date or time",
  amount: "Amount",
  identifier: "Identifier",
  url: "Link",
};
