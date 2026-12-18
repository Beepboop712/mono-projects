import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { DEMO_USER, RELAY_CHANNEL, WORKSPACE_ID } from "@/lib/constants";
import { logActivity, now } from "@/lib/db/helpers";
import { isRunning, startTask } from "@/lib/engine/live";
import { pruneByRetention } from "@/lib/engine/retention";
import { isDue } from "@/lib/scheduler";
import { newId } from "@/lib/utils";

const { monitors, tasks } = schema;

export function runMonitorNow(monitorId: string, trigger: "manual" | "schedule") {
  const db = getDb();
  const m = db.select().from(monitors).where(eq(monitors.id, monitorId)).get();
  if (!m) throw new Error("Monitor not found");
  const ts = now();
  const taskId = newId("task");
  db.insert(tasks)
    .values({
      id: taskId,
      workspaceId: WORKSPACE_ID,
      spaceId: m.spaceId,
      title: `${m.name} · ${trigger === "manual" ? "manual run" : "scheduled run"}`,
      request: m.prompt,
      status: "active",
      riskLevel: "medium",
      confidence: 0,
      riskNotes: [
        m.standingApproval
          ? `Standing approval: Relay may post results to ${m.destination} without asking. Irreversible actions still require approval.`
          : `Results for ${m.destination} will be drafted and wait for approval.`,
      ],
      sources: [],
      narration: "",
      error: null,
      sessionId: null,
      costUsd: 0,
      createdBy: trigger === "manual" ? DEMO_USER.id : "user-relay",
      source: "monitor",
      channel: RELAY_CHANNEL,
      monitorId: m.id,
      createdAt: ts,
      updatedAt: ts,
    })
    .run();
  db.update(monitors).set({ lastRunAt: ts, lastRunTaskId: taskId }).where(eq(monitors.id, monitorId)).run();
  logActivity({ taskId, actorType: trigger === "manual" ? "user" : "relay", kind: "system", action: trigger === "manual" ? "Ran monitor now" : "Scheduled monitor run", tool: "monitors", result: m.name });
  startTask(taskId);
  return { taskId };
}

export async function runDueMonitors() {
  const db = getDb();
  const active = db.select().from(monitors).where(eq(monitors.status, "active")).all();
  for (const m of active) {
    if (!isDue(m.schedule, m.lastRunAt)) continue;
    // Never stack runs: if the previous run of this monitor is still going, wait for the next tick.
    if (m.lastRunTaskId && isRunning(m.lastRunTaskId)) continue;
    runMonitorNow(m.id, "schedule");
  }
  pruneByRetention();
}
