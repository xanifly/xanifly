import { context } from "xanix";
import { Auth } from "@/auth/session";
import { AiMessageModel } from "xanos/db";
import { canUserAccessOrg } from "@/workspace-ai/authGuard";

/**
 * GET /api/ai/messages?orgId=...&room=chat:...
 * Loads persisted AI conversation history for a room.
 */
export async function GET() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const query = context().query;
    const orgId = Number(query.get("orgId") ?? 0);
    const room = String(query.get("room") ?? "").trim();
    const limit = Math.min(50, Math.max(5, Number(query.get("limit") ?? 15) || 15));
    const beforeId = Number(query.get("beforeId") ?? 0);

    if (!orgId || !room) {
      return Response.json(
        { ok: false, error: "orgId and room are required." },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const where: Record<string, any> = { organization: orgId, room };
    if (beforeId > 0) {
      where.id = { lt: beforeId };
    }

    const rows = await AiMessageModel.find({
      where,
      select: { id: true, role: true, content: true, card: true, createdAt: true },
      order: { id: "desc" },
      limit: { take: limit + 1, skip: 0 },
    });

    const list = Array.isArray(rows) ? rows : [];
    const hasMore = list.length > limit;
    const pageRows = (hasMore ? list.slice(0, limit) : list).reverse();

    const messages = pageRows.map((r) => ({
      id: r.id,
      role: r.role === "assistant" ? "assistant" : "user",
      content: String(r.content ?? ""),
      ...(r.card ? { card: r.card } : {}),
    }));

    return Response.json({
      ok: true,
      messages,
      hasMore,
      nextCursor: hasMore && messages.length > 0 ? messages[0]!.id : null,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to load messages.",
      },
      { status: 500 },
    );
  }
}

/**
 * POST /api/ai/messages
 * Persists a single user or assistant chat message.
 */
export async function POST() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await context().body<{
      orgId?: number;
      room?: string;
      role?: "user" | "assistant";
      content?: string;
      card?: Record<string, unknown> | null;
    }>();

    const orgId = Number(body?.orgId ?? 0);
    const room = String(body?.room ?? "").trim();
    const role = body?.role === "assistant" ? "assistant" : "user";
    const content = String(body?.content ?? "").trim();
    const card =
      body?.card && typeof body.card === "object" ? body.card : null;

    if (!orgId || !room || (!content && !card)) {
      return Response.json(
        { ok: false, error: "orgId, room, and content or card are required." },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const saved = await AiMessageModel.create({
      data: {
        organization: orgId,
        user: user.id,
        room: room.slice(0, 100),
        role,
        content: content || " ",
        card,
      },
    });

    return Response.json({ ok: true, id: saved?.[0]?.id ?? null });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to save message.",
      },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/ai/messages?orgId=...&room=chat:...
 * Clears all messages for a room.
 */
export async function DELETE() {
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const query = context().query;
    const orgId = Number(query.get("orgId") ?? 0);
    const room = String(query.get("room") ?? "").trim();

    if (!orgId || !room) {
      return Response.json(
        { ok: false, error: "orgId and room are required." },
        { status: 400 },
      );
    }
    if (!(await canUserAccessOrg(user.id, orgId))) {
      return Response.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    await AiMessageModel.delete({
      where: { organization: orgId, room },
    });

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to clear messages.",
      },
      { status: 500 },
    );
  }
}
