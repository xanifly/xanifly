import { context } from "xanix";
import { Auth } from "@/auth/session";
import { AiTaskModel } from "xanos/db";
import { canUserAccessOrg } from "@/workspace-ai/authGuard";

/**
 * GET /api/ai/tasks?orgId=...&status=pending
 * Lists queued/scheduled AI tasks for an organization.
 */
export async function GET() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const query = context().query;
    const orgId = Number(query.get("orgId") ?? 0);
    const status = String(query.get("status") ?? "pending").trim();

    if (!orgId) {
      return Response.json(
        { ok: false, error: "orgId is required." },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const where: Record<string, any> = { organization: orgId };
    if (status && status !== "all") {
      where.status = status;
    }

    const rows = await AiTaskModel.find({
      where,
      order: { runAt: "asc" },
      limit: { take: 50, skip: 0 },
    });

    return Response.json({ ok: true, count: rows.length, tasks: rows });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to load AI tasks.",
      },
      { status: 500 },
    );
  }
}

/**
 * POST /api/ai/tasks
 * Creates a new queued/scheduled AI task (email, reminder, or deferred action).
 */
export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      branchId?: number | null;
      type?: "email" | "reminder" | "action";
      title?: string;
      payload?: Record<string, unknown>;
      runAt?: string;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const type =
      body?.type === "email" || body?.type === "action"
        ? body.type
        : "reminder";
    const title = String(body?.title ?? "").trim();
    const runAtDate = body?.runAt ? new Date(body.runAt) : null;

    if (!orgId || !title || !runAtDate || Number.isNaN(runAtDate.getTime())) {
      return Response.json(
        {
          ok: false,
          error: "Missing or invalid fields: orgId, title, runAt (ISO date).",
        },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const created = await AiTaskModel.create({
      data: {
        organization: orgId,
        branch: body?.branchId ? Number(body.branchId) : null,
        createdBy: user.id,
        type,
        title: title.slice(0, 200),
        payload:
          body?.payload && typeof body.payload === "object" ? body.payload : {},
        runAt: runAtDate,
        status: "pending",
        result: null,
        executedAt: null,
      },
    });

    return Response.json({ ok: true, task: created });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to schedule task.",
      },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/ai/tasks
 * Cancels a queued AI task by id.
 */
export async function PATCH() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      taskId?: number;
      status?: "cancelled";
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const taskId = Number(body?.taskId ?? 0);

    if (!orgId || !taskId) {
      return Response.json(
        { ok: false, error: "orgId and taskId are required." },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const rows = await AiTaskModel.find({
      where: { id: taskId, organization: orgId },
      limit: { take: 1, skip: 0 },
    });
    const task = rows?.[0];
    if (!task) {
      return Response.json({ ok: false, error: "Task not found." }, { status: 404 });
    }
    if (task.status !== "pending") {
      return Response.json(
        { ok: false, error: `Task is already ${task.status}.` },
        { status: 400 },
      );
    }

    await AiTaskModel.update({
      where: { id: taskId },
      data: { status: "cancelled" },
    });

    return Response.json({ ok: true, taskId, status: "cancelled" });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to cancel task.",
      },
      { status: 500 },
    );
  }
}
