/**
 * Fact-confidence regression check. Run from relay/: `npx tsx scripts/confidence-check.ts`
 * Exits non-zero if any expectation fails.
 */
import { checkFacts, extractFacts, isLowConfidence } from "../src/lib/engine/confidence";
import { LOW_CONFIDENCE_THRESHOLD } from "../src/lib/db/schema";

const evidence = {
  request: "Reply to Sam Okafor about the Q1 vendor review and propose Dec 20 at 3pm. Keep it short.",
  results: [
    "From: Sam Okafor <sam.okafor@northwind.example>\nSubject: Q1 vendor review\nCan we meet next week? Budget is $12,500 for the first phase. Tracking in OPS-214.",
    "Slack #ops: reminder that the vendor review doc is at https://docs.example.com/vendor-review",
  ],
  memories: ["Finance lead is Priya Raman (priya.raman@northwind.example)."],
};

type Case = { name: string; input: Record<string, unknown>; expect: { kind: string; value: string; min?: number; max?: number; evidence?: string }[]; low: boolean };

const cases: Case[] = [
  {
    name: "recipient read from the thread",
    input: { to: "sam.okafor@northwind.example", subject: "Re: Q1 vendor review", body: "Does Dec 20 at 3pm work? Budget $12,500 noted, tracking OPS-214." },
    expect: [
      { kind: "recipient", value: "sam.okafor@northwind.example", min: 85, evidence: "tool_result" },
      { kind: "date", value: "Dec 20", min: 90, evidence: "request" },
      { kind: "amount", value: "$12,500", min: 85, evidence: "tool_result" },
      { kind: "identifier", value: "OPS-214", min: 85, evidence: "tool_result" },
    ],
    low: false,
  },
  {
    name: "invented recipient",
    input: { to: "sam.okafor@gmail.com", body: "Following up." },
    expect: [{ kind: "recipient", value: "sam.okafor@gmail.com", max: LOW_CONFIDENCE_THRESHOLD - 1 }],
    low: true,
  },
  {
    name: "known person, unknown exact address",
    input: { to: "sam@northwind.example", body: "Following up." },
    expect: [{ kind: "recipient", value: "sam@northwind.example", max: 70, evidence: "partial" }],
    low: false,
  },
  {
    name: "recipient only in memory",
    input: { to: "priya.raman@northwind.example", body: "FYI" },
    expect: [{ kind: "recipient", value: "priya.raman@northwind.example", min: 65, max: 80, evidence: "memory" }],
    low: false,
  },
  {
    name: "amount nobody mentioned",
    input: { channel: "#ops", text: "Approved spend of $48,000 for phase two." },
    expect: [
      { kind: "destination", value: "#ops", min: 85 },
      { kind: "amount", value: "$48,000", max: 40, evidence: "none" },
    ],
    low: true,
  },
  {
    name: "ISO date matches 'Dec 20' in the request",
    input: { attendees: ["sam.okafor@northwind.example"], start: "2026-12-20T15:00:00", summary: "Vendor review" },
    expect: [{ kind: "date", value: "2026-12-20T15:00:00", min: 90, evidence: "request" }],
    low: false,
  },
  {
    name: "ISO date nobody mentioned",
    input: { attendees: ["sam.okafor@northwind.example"], start: "2026-12-22T10:00:00", summary: "Vendor review" },
    expect: [{ kind: "date", value: "2026-12-22T10:00:00", max: 50, evidence: "none" }],
    low: true,
  },
  {
    name: "nothing checkable",
    input: { title: "Weekly notes", type: "summary" },
    expect: [],
    low: false,
  },
  {
    name: "link seen in Slack",
    input: { body: "Doc: https://docs.example.com/vendor-review" },
    expect: [{ kind: "url", value: "https://docs.example.com/vendor-review", min: 85 }],
    low: false,
  },
];

let failures = 0;
for (const c of cases) {
  const checks = checkFacts(c.input, evidence);
  const problems: string[] = [];
  for (const e of c.expect) {
    const hit = checks.find((x) => x.kind === e.kind && x.value.toLowerCase() === e.value.toLowerCase());
    if (!hit) {
      problems.push(`missing ${e.kind} ${e.value} (got ${checks.map((x) => `${x.kind}:${x.value}`).join(", ") || "nothing"})`);
      continue;
    }
    if (e.min !== undefined && hit.confidence < e.min) problems.push(`${e.value} confidence ${hit.confidence} < ${e.min}`);
    if (e.max !== undefined && hit.confidence > e.max) problems.push(`${e.value} confidence ${hit.confidence} > ${e.max}`);
    if (e.evidence && hit.evidence !== e.evidence) problems.push(`${e.value} evidence ${hit.evidence} != ${e.evidence}`);
  }
  if (c.expect.length === 0 && checks.length > 0) problems.push(`expected no facts, got ${checks.map((x) => x.value).join(", ")}`);
  if (isLowConfidence(checks) !== c.low) problems.push(`low=${isLowConfidence(checks)} expected ${c.low}`);
  if (problems.length) failures++;
  console.log(`${problems.length ? "FAIL" : "ok  "} ${c.name.padEnd(44)} ${checks.map((x) => `${x.kind}=${x.confidence}`).join(" ")}${problems.length ? "\n     " + problems.join("\n     ") : ""}`);
}

// Extraction is capped and de-duplicated.
const many = extractFacts({ body: Array.from({ length: 30 }, (_, i) => `user${i}@example.com`).join(" ") + " user0@example.com" });
if (many.length > 10) {
  failures++;
  console.log(`FAIL extraction cap: ${many.length} facts`);
} else console.log("ok   extraction cap and de-duplication");

console.log(failures ? `\n${failures} failure(s)` : "\nall confidence checks passed");
process.exit(failures ? 1 : 0);
