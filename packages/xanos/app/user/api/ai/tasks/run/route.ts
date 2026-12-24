import { context } from "xanix";
import { Auth } from "@/auth/session";
import { runDueAiTasks } from "@/workspace-ai/taskRunner";

/**
 * POST /api/ai/tasks/run
 *
 * Manual or external cron trigger for due pending AI tasks (`runAt <= now`)
 * and expired AI message pruning.
 * Auth: signed-in user OR header `x-cron-secret: <process.env.CRON_SECRET>`.
 */
export async function POST() {
  const user = Auth.data();
  const cronSecret = String(process.env.CRON_SECRET ?? "").trim();
  const reqSecret = context().request.headers.get("x-cron-secret") ?? "";

  if (!user && (!cronSecret || reqSecret !== cronSecret)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await runDueAiTasks({ forcePrune: true });
    return Response.json({ ok: true, ...summary });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Task runner failed.",
      },
      { status: 500 },
    );
  }
}
