import { context } from "xanix";
import { Auth } from "@/auth/session";
import { AiTaskModel, NotificationModel } from "xanos/db";
import { sendOrgResendEmail } from "@xanos/resend/client";

/**
 * POST /api/ai/tasks/run
 *
 * Processes due pending AI tasks (`runAt <= now`).
 * Can be called by an authenticated user OR by an external cron using
 * header `x-cron-secret: <process.env.CRON_SECRET>`.
 */
export async function POST() {
  const user = Auth.data();
  const cronSecret = String(process.env.CRON_SECRET ?? "").trim();
  const reqSecret = context().request.headers.get("x-cron-secret") ?? "";

  if (!user && (!cronSecret || reqSecret !== cronSecret)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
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
          // reminder / action -> create in-app notification if we have a user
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
              err instanceof Error ? err.message.slice(0, 950) : "Execution failed.",
          },
        });
      }
    }

    return Response.json({
      ok: true,
      processed,
      succeeded,
      failed,
    });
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
