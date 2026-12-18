import "server-only";
import { and, eq, inArray, lt } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { WORKSPACE_ID } from "@/lib/constants";
import { logActivity } from "@/lib/db/helpers";

const { workspaces, activityEvents, toolCalls, tasks } = schema;

/**
 * Enforce Settings → "Keep activity for N days". Removes old activity events and the tool-call
 * audit rows of long-finished tasks. Tasks, Pages, approvals, memories, and rules are kept.
 * Runs at most once per day.
 */
let lastPruneDay = "";

export function pruneByRetention(now = new Date()) {
  const day = now.toDateString();
  if (day === lastPruneDay) return { events: 0, toolCalls: 0 };
  lastPruneDay = day;

  const db = getDb();
  const ws = db.select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get();
  if (!ws) return { events: 0, toolCalls: 0 };
  const cutoff = new Date(now.getTime() - ws.settings.retentionDays * 86_400_000);

  const oldEvents = db.select({ id: activityEvents.id }).from(activityEvents).where(and(eq(activityEvents.workspaceId, WORKSPACE_ID), lt(activityEvents.createdAt, cutoff))).all();
  if (oldEvents.length) db.delete(activityEvents).where(inArray(activityEvents.id, oldEvents.map((e) => e.id))).run();

  const finished = db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.workspaceId, WORKSPACE_ID), lt(tasks.updatedAt, cutoff), inArray(tasks.status, ["completed", "failed"])))
    .all()
    .map((t) => t.id);
  let removedCalls = 0;
  if (finished.length) {
    removedCalls = db.select({ id: toolCalls.id }).from(toolCalls).where(inArray(toolCalls.taskId, finished)).all().length;
    if (removedCalls) db.delete(toolCalls).where(inArray(toolCalls.taskId, finished)).run();
  }

  if (oldEvents.length || removedCalls) {
    logActivity({ actorType: "relay", kind: "system", action: "Applied retention policy", tool: null, result: `Removed ${oldEvents.length} activity events and ${removedCalls} tool-call records older than ${ws.settings.retentionDays} days` });
  }
  return { events: oldEvents.length, toolCalls: removedCalls };
}
