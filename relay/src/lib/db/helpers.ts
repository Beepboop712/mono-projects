import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { ActivityKind, Message, Task, TaskStep } from "@/lib/db/schema";
import { DEMO_USER, WORKSPACE_ID } from "@/lib/constants";
import { newId } from "@/lib/utils";

const { activityEvents, messages, tasks, taskSteps, approvals } = schema;

export function now() {
  return new Date();
}

export function logActivity(input: { taskId?: string | null; actorType: "user" | "relay"; kind: ActivityKind; action: string; tool?: string | null; result: string }) {
  getDb()
    .insert(activityEvents)
    .values({
      id: newId("act"),
      workspaceId: WORKSPACE_ID,
      taskId: input.taskId ?? null,
      actorType: input.actorType,
      actorName: input.actorType === "relay" ? "Relay" : DEMO_USER.name,
      kind: input.kind,
      action: input.action,
      tool: input.tool ?? null,
      result: input.result.length > 240 ? `${input.result.slice(0, 237)}…` : input.result,
      createdAt: now(),
    })
    .run();
}

export function insertMessage(input: Omit<Message, "id" | "createdAt" | "reactions"> & { reactions?: Message["reactions"] }): Message {
  const msg: Message = { ...input, id: newId("msg"), createdAt: now(), reactions: input.reactions ?? [] };
  getDb().insert(messages).values(msg).run();
  return msg;
}

export function taskById(taskId: string): Task {
  const t = getDb().select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!t) throw new Error(`Task not found: ${taskId}`);
  return t;
}

export function stepsFor(taskId: string): TaskStep[] {
  return getDb().select().from(taskSteps).where(eq(taskSteps.taskId, taskId)).orderBy(asc(taskSteps.position)).all();
}

export function touchTask(taskId: string, patch: Partial<Task>) {
  getDb()
    .update(tasks)
    .set({ ...patch, updatedAt: now() })
    .where(eq(tasks.id, taskId))
    .run();
}

export function pendingApprovalCount(taskId: string) {
  return getDb().select().from(approvals).where(and(eq(approvals.taskId, taskId), eq(approvals.status, "pending"))).all().length;
}

export function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
