import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { WORKSPACE_ID } from "@/lib/constants";
import type { Approval, Page, Space, Task, TaskStep } from "@/lib/db/schema";
import { isRunning } from "@/lib/engine/live";

const { workspaces, users, integrations, spaces, tasks, taskSteps, toolCalls, pages, approvals, monitors, memories, policyRules, activityEvents, messages } = schema;

export async function getWorkspace() {
  return getDb().select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!;
}

export async function getUsers() {
  return getDb().select().from(users).where(eq(users.workspaceId, WORKSPACE_ID)).all();
}

const STATUS_ORDER: Record<string, number> = { connected: 0, pending: 1, needs_auth: 2, failed: 3, disabled: 4 };

/** Connected connectors first, then by name, so the usable ones are not buried under unused ones. */
export async function getIntegrations() {
  const rows = getDb().select().from(integrations).where(eq(integrations.workspaceId, WORKSPACE_ID)).orderBy(asc(integrations.displayName)).all();
  return rows.sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || a.displayName.localeCompare(b.displayName));
}

export async function getSpaces(): Promise<Space[]> {
  return getDb().select().from(spaces).where(eq(spaces.workspaceId, WORKSPACE_ID)).orderBy(asc(spaces.createdAt)).all();
}

export async function getSpace(id: string) {
  return getDb().select().from(spaces).where(eq(spaces.id, id)).get() ?? null;
}

export async function getTasks(): Promise<Task[]> {
  return getDb().select().from(tasks).where(eq(tasks.workspaceId, WORKSPACE_ID)).orderBy(desc(tasks.updatedAt)).all();
}

export async function getTask(id: string) {
  return getDb().select().from(tasks).where(eq(tasks.id, id)).get() ?? null;
}

export async function getTaskSteps(taskId: string): Promise<TaskStep[]> {
  return getDb().select().from(taskSteps).where(eq(taskSteps.taskId, taskId)).orderBy(asc(taskSteps.position)).all();
}

export async function getPendingApprovals(taskId: string): Promise<Approval[]> {
  return getDb().select().from(approvals).where(and(eq(approvals.taskId, taskId), eq(approvals.status, "pending"))).orderBy(asc(approvals.createdAt)).all();
}

export async function getTaskApprovals(taskId: string): Promise<Approval[]> {
  return getDb().select().from(approvals).where(eq(approvals.taskId, taskId)).orderBy(desc(approvals.createdAt)).all();
}

export async function getToolCalls(taskId: string) {
  return getDb().select().from(toolCalls).where(eq(toolCalls.taskId, taskId)).orderBy(asc(toolCalls.createdAt)).all();
}

export async function getPages(): Promise<Page[]> {
  return getDb().select().from(pages).where(eq(pages.workspaceId, WORKSPACE_ID)).orderBy(desc(pages.updatedAt)).all();
}

export async function getPage(id: string) {
  return getDb().select().from(pages).where(eq(pages.id, id)).get() ?? null;
}

export async function getPagesForSpace(spaceId: string) {
  return getDb().select().from(pages).where(eq(pages.spaceId, spaceId)).orderBy(desc(pages.updatedAt)).all();
}

export async function getPagesForTask(taskId: string) {
  return getDb().select().from(pages).where(eq(pages.taskId, taskId)).orderBy(desc(pages.updatedAt)).all();
}

export async function getMonitors(spaceId?: string) {
  const db = getDb();
  if (spaceId) return db.select().from(monitors).where(eq(monitors.spaceId, spaceId)).orderBy(desc(monitors.createdAt)).all();
  return db.select().from(monitors).orderBy(desc(monitors.createdAt)).all();
}

export async function getMemories(spaceId?: string | null) {
  const db = getDb();
  if (spaceId) return db.select().from(memories).where(eq(memories.spaceId, spaceId)).orderBy(desc(memories.confidence)).all();
  return db.select().from(memories).where(eq(memories.workspaceId, WORKSPACE_ID)).orderBy(desc(memories.confidence)).all();
}

export async function getPolicyRules() {
  return getDb().select().from(policyRules).where(eq(policyRules.workspaceId, WORKSPACE_ID)).orderBy(desc(policyRules.createdAt)).all();
}

export async function getActivity(limit = 300) {
  return getDb().select().from(activityEvents).where(eq(activityEvents.workspaceId, WORKSPACE_ID)).orderBy(desc(activityEvents.createdAt)).limit(limit).all();
}

export async function getTaskActivity(taskId: string) {
  return getDb().select().from(activityEvents).where(eq(activityEvents.taskId, taskId)).orderBy(asc(activityEvents.createdAt)).all();
}

export async function getMessages() {
  return getDb().select().from(messages).orderBy(asc(messages.createdAt)).all();
}

export async function getTasksForSpace(spaceId: string) {
  return getDb().select().from(tasks).where(eq(tasks.spaceId, spaceId)).orderBy(desc(tasks.updatedAt)).all();
}

export async function getSpaceActivity(spaceId: string, limit = 12) {
  const db = getDb();
  const ids = db.select({ id: tasks.id }).from(tasks).where(eq(tasks.spaceId, spaceId)).all().map((t) => t.id);
  if (ids.length === 0) return [];
  return db.select().from(activityEvents).where(inArray(activityEvents.taskId, ids)).orderBy(desc(activityEvents.createdAt)).limit(limit).all();
}

export async function getTaskDetail(id: string) {
  const task = await getTask(id);
  if (!task) return null;
  const [steps, pending, history, taskPages, activity, calls, space] = await Promise.all([
    getTaskSteps(id),
    getPendingApprovals(id),
    getTaskApprovals(id),
    getPagesForTask(id),
    getTaskActivity(id),
    getToolCalls(id),
    task.spaceId ? getSpace(task.spaceId) : Promise.resolve(null),
  ]);
  const relatedMemories = (await getMemories(task.spaceId ?? null)).slice(0, 6);
  return { task, steps, approvals: pending, approvalHistory: history, pages: taskPages, activity, toolCalls: calls, space, memories: relatedMemories, running: isRunning(id) };
}

export async function getHomeData() {
  const [allTasks, allPages, allMonitors, allSpaces, connectors, rules] = await Promise.all([getTasks(), getPages(), getMonitors(), getSpaces(), getIntegrations(), getPolicyRules()]);
  const awaiting = allTasks.filter((t) => t.status === "awaiting_approval");
  const db = getDb();
  const pending = awaiting.length
    ? db
        .select()
        .from(approvals)
        .where(and(inArray(approvals.taskId, awaiting.map((t) => t.id)), eq(approvals.status, "pending")))
        .all()
    : [];
  return {
    tasks: allTasks,
    awaiting,
    approvals: pending,
    active: allTasks.filter((t) => t.status === "active"),
    recentPages: allPages.slice(0, 6),
    monitors: allMonitors,
    spaces: allSpaces,
    connectors,
    rules,
  };
}

export async function getSearchIndex() {
  const [p, s, t] = await Promise.all([getPages(), getSpaces(), getTasks()]);
  return {
    pages: p.map((x) => ({ id: x.id, title: x.title, type: x.type, status: x.status })),
    spaces: s.map((x) => ({ id: x.id, name: x.name, icon: x.icon })),
    tasks: t.map((x) => ({ id: x.id, title: x.title, status: x.status })),
  };
}

export async function getNotifications() {
  const [t, p] = await Promise.all([getTasks(), getPages()]);
  const items: { id: string; title: string; detail: string; href: string; tone: "warn" | "good" | "neutral"; at: Date }[] = [];
  for (const task of t.filter((x) => x.status === "awaiting_approval")) {
    items.push({ id: `n-${task.id}`, title: "Approval needed", detail: task.title, href: `/work/${task.id}`, tone: "warn", at: task.updatedAt });
  }
  for (const page of p.filter((x) => x.status === "review").slice(0, 3)) {
    items.push({ id: `n-${page.id}`, title: "Page ready for review", detail: page.title, href: `/pages/${page.id}`, tone: "good", at: page.updatedAt });
  }
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 6);
}
