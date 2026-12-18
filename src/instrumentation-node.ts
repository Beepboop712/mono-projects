import { startScheduler } from "@/lib/scheduler";
import { runDueMonitors } from "@/lib/engine/monitors";
import { recoverInterruptedTasks } from "@/lib/engine/live";

try {
  const n = recoverInterruptedTasks();
  if (n > 0) console.log(`[relay] marked ${n} interrupted task(s) after restart`);
} catch (e) {
  console.error("[relay] task recovery failed", e);
}

startScheduler(runDueMonitors);
