/**
 * Minimal in-process scheduler for monitors. Started once from instrumentation.ts.
 * Schedules are the fixed presets offered in the Create monitor form.
 */

export const SCHEDULES = ["Every weekday at 9:00 AM", "Every day at 8:00 AM", "Every Monday at 8:00 AM", "Every hour", "Every 15 minutes"] as const;

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function atOrAfter(now: Date, hour: number, minute = 0) {
  return now.getHours() > hour || (now.getHours() === hour && now.getMinutes() >= minute);
}

/** True when a monitor with this schedule should run now given its last run. */
export function isDue(schedule: string, lastRunAt: Date | null, now = new Date()): boolean {
  const ranToday = lastRunAt ? sameDay(lastRunAt, now) : false;
  switch (schedule) {
    case "Every weekday at 9:00 AM": {
      const weekday = now.getDay() >= 1 && now.getDay() <= 5;
      return weekday && atOrAfter(now, 9) && !ranToday;
    }
    case "Every day at 8:00 AM":
      return atOrAfter(now, 8) && !ranToday;
    case "Every Monday at 8:00 AM":
      return now.getDay() === 1 && atOrAfter(now, 8) && !ranToday;
    case "Every hour":
      return !lastRunAt || now.getTime() - lastRunAt.getTime() >= 60 * 60_000;
    case "Every 15 minutes":
      return !lastRunAt || now.getTime() - lastRunAt.getTime() >= 15 * 60_000;
    default:
      return false;
  }
}

const globalForScheduler = globalThis as unknown as { __relaySchedulerStarted?: boolean };

export function startScheduler(tick: () => Promise<void>, intervalMs = 60_000) {
  if (globalForScheduler.__relaySchedulerStarted) return;
  globalForScheduler.__relaySchedulerStarted = true;
  const run = () => {
    tick().catch((e) => console.error("[relay scheduler]", e));
  };
  setTimeout(run, 10_000);
  setInterval(run, intervalMs);
}
