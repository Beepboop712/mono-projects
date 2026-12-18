/**
 * Scheduler regression check. Run from relay/: `npx tsx scripts/scheduler-check.ts`
 */
import { isDue, SCHEDULES } from "../src/lib/scheduler";

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);
// 2026-10-19 is a Monday.
const mon9 = at(2026, 10, 19, 9, 5);
const mon8 = at(2026, 10, 19, 8, 30);
const sat10 = at(2026, 10, 24, 10, 0);
const tue8 = at(2026, 10, 20, 8, 15);

type Case = { schedule: (typeof SCHEDULES)[number]; last: Date | null; now: Date; due: boolean; note: string };
const cases: Case[] = [
  { schedule: "Every weekday at 9:00 AM", last: null, now: mon9, due: true, note: "weekday after 9, never run" },
  { schedule: "Every weekday at 9:00 AM", last: null, now: mon8, due: false, note: "weekday before 9" },
  { schedule: "Every weekday at 9:00 AM", last: at(2026, 10, 19, 9, 1), now: mon9, due: false, note: "already ran today" },
  { schedule: "Every weekday at 9:00 AM", last: at(2026, 10, 16, 9, 1), now: mon9, due: true, note: "ran Friday, now Monday" },
  { schedule: "Every weekday at 9:00 AM", last: null, now: sat10, due: false, note: "weekend" },
  { schedule: "Every day at 8:00 AM", last: null, now: sat10, due: true, note: "weekend ok for daily" },
  { schedule: "Every day at 8:00 AM", last: at(2026, 10, 24, 8, 2), now: sat10, due: false, note: "daily already ran" },
  { schedule: "Every Monday at 8:00 AM", last: null, now: mon8, due: true, note: "monday 8:30" },
  { schedule: "Every Monday at 8:00 AM", last: null, now: tue8, due: false, note: "tuesday" },
  { schedule: "Every hour", last: at(2026, 10, 19, 8, 0), now: mon9, due: true, note: "65 min since" },
  { schedule: "Every hour", last: at(2026, 10, 19, 8, 30), now: mon9, due: false, note: "35 min since" },
  { schedule: "Every 15 minutes", last: at(2026, 10, 19, 8, 49), now: mon9, due: true, note: "16 min since" },
  { schedule: "Every 15 minutes", last: at(2026, 10, 19, 8, 55), now: mon9, due: false, note: "10 min since" },
];

let failures = 0;
for (const c of cases) {
  const got = isDue(c.schedule, c.last, c.now);
  const ok = got === c.due;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${c.schedule.padEnd(26)} ${c.note.padEnd(28)} expected ${c.due} got ${got}`);
}
// Unknown schedule strings must never fire.
if (isDue("Every blue moon", null, mon9)) {
  failures++;
  console.log("FAIL unknown schedule fired");
} else console.log("ok   unknown schedule never fires");

console.log(failures ? `\n${failures} failure(s)` : "\nall scheduler checks passed");
process.exit(failures ? 1 : 0);
