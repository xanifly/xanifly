import { AiMessageModel, AiTaskModel, NotificationModel } from "xanos/db";
import { sendOrgResendEmail } from "@xanos/resend/client";

const CRON_KEY = "__XANOS_AI_TASK_CRON__";
const PRUNE_KEY = "__XANOS_AI_LAST_PRUNE__";
const RUN_INTERVAL_MS = 60_000; // every 1 minute
const PRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000; // once every 24 hours

export interface AiTaskRunSummary {
  processed: number;
  succeeded: number;
  failed: number;
  prunedMessages: number;
}

/**
 * Processes due pending AI tasks (`runAt <= now`) and optionally prunes
 * expired `ai_messages` rows (default retention: 30 days).
 */
export async function runDueAiTasks(options?: {
  forcePrune?: boolean;
}): Promise<AiTaskRunSummary> {
  const now = new Date();
  const dueTasks = await AiTaskModel.find({
    where: {
      status: "pending",
      runAt: { lte: now },
    },
    order: { runAt: "asc" },
    limit: { take: 25, skip: 0 },
  });

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const task of dueTasks ?? []) {
    processed += 1;
    await AiTaskModel.update({
      where: { id: task.id },
      data: { status: "processing" },
    });

    const orgId = Number(
      typeof task.organization === "object"
        ? (task.organization as any)?.id
        : task.organization,
    );
    const userId = Number(
      typeof task.createdBy === "object"
        ? (task.createdBy as any)?.id
        : task.createdBy,
    );
    const payload = (task.payload ?? {}) as Record<string, any>;

    try {
      if (task.type === "email") {
        const to = payload.to;
        const subject = String(payload.subject ?? task.title).trim();
        const text = String(payload.body ?? payload.text ?? task.title).trim();
        if (!to) {
          throw new Error("Missing recipient email (payload.to).");
        }
        const res = await sendOrgResendEmail(orgId, { to, subject, text });
        if (!res.ok) {
          throw new Error((res as any).error || "Resend email failed.");
        }
        await AiTaskModel.update({
          where: { id: task.id },
          data: {
            status: "done",
            executedAt: new Date(),
            result: `Email sent to ${String(to)}`,
          },
        });
        succeeded += 1;
      } else {
        if (userId > 0) {
          await NotificationModel.create({
            data: {
              user: userId,
              organization: orgId || null,
              branch: null,
              type: "ai_reminder",
              channel: "in_app",
              title: task.title,
              message: String(payload.note ?? payload.message ?? task.title),
              actionUrl: null,
              readAt: null,
              metadata: { taskId: task.id, taskType: task.type },
            },
          });
        }
        await AiTaskModel.update({
          where: { id: task.id },
          data: {
            status: "done",
            executedAt: new Date(),
            result:
              task.type === "reminder"
                ? "Reminder notification created."
                : "Deferred action notified.",
          },
        });
        succeeded += 1;
      }
    } catch (err) {
      failed += 1;
      await AiTaskModel.update({
        where: { id: task.id },
        data: {
          status: "failed",
          executedAt: new Date(),
          result:
            err instanceof Error
              ? err.message.slice(0, 950)
              : "Execution failed.",
        },
      });
    }
  }

  let prunedMessages = 0;
  const g = globalThis as Record<string, any>;
  const lastPrune = Number(g[PRUNE_KEY] ?? 0);
  const shouldPrune =
    options?.forcePrune || Date.now() - lastPrune >= PRUNE_INTERVAL_MS;

  if (shouldPrune) {
    try {
      const retentionDays = Math.max(
        1,
        Number(process.env.AI_MESSAGE_RETENTION_DAYS ?? 30) || 30,
      );
      const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      const deleted = await AiMessageModel.delete({
        where: { createdAt: { lt: cutoff } },
      });
      prunedMessages = Array.isArray(deleted) ? deleted.length : 0;
      g[PRUNE_KEY] = Date.now();
    } catch {
      // keep task runner resilient
    }
  }

  return { processed, succeeded, failed, prunedMessages };
}

/**
 * Starts a single process-wide 60-second background runner on the server.
 * Safe against HMR / repeated imports via `globalThis`.
 */
export function startAiTaskCron(): void {
  if (!IS_SSR) return;
  const g = globalThis as Record<string, any>;
  if (g[CRON_KEY]) return;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runDueAiTasks();
    } catch {
      // ignore transient DB errors on background tick
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => {
    void tick();
  }, RUN_INTERVAL_MS);

  if (typeof (timer as any).unref === "function") {
    (timer as any).unref();
  }

  g[CRON_KEY] = timer;
}
