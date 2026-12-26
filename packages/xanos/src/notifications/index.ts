import {
  NotificationModel,
  OrganizationModel,
  UserModel,
  UserOrganizationModel,
} from "../db";

export type NotificationType =
  | "info"
  | "success"
  | "warning"
  | "error"
  | (string & {});

export type NotificationSendInput = {
  orgId: number;
  branchId?: number | null;
  title: string;
  message: string;
  href?: string | null;
  type?: NotificationType;
  /** Optional permission key (e.g. "orders:view", "chat:view") to filter org team recipients. */
  permission?: string;
  /** Optional explicit user IDs (e.g. assigned agent). */
  userIds?: number[];
  /** Include main org owner even when filtering by permission/userIds (default: true). */
  includeOwner?: boolean;
  /** Exclude a specific actor user ID (e.g. the user who performed the action). */
  excludeUserId?: number | null;
  /** Optional structured metadata attached to the notification record. */
  metadata?: Record<string, unknown>;
};

export type NotificationSendResult = {
  ok: boolean;
  count: number;
  recipientIds: number[];
  error?: string;
};

function parsePermissions(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((p) => String(p).trim()).filter(Boolean);
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((p) => String(p).trim()).filter(Boolean);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function memberHasPermission(
  memberPerms: string[],
  required: string,
): boolean {
  if (!required) return true;
  if (memberPerms.includes("*") || memberPerms.includes(required)) return true;
  const colonIdx = required.indexOf(":");
  if (colonIdx > 0) {
    const appPrefix = required.slice(0, colonIdx);
    if (memberPerms.includes(`${appPrefix}:*`)) return true;
  }
  return false;
}

async function createNotificationsForUsers(
  recipientIds: number[],
  input: {
    orgId?: number | null;
    branchId?: number | null;
    type?: NotificationType;
    title: string;
    message: string;
    href?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<NotificationSendResult> {
  if (recipientIds.length === 0) {
    return { ok: true, count: 0, recipientIds: [] };
  }
  const type = String(input.type ?? "info").trim().slice(0, 80) || "info";
  const actionUrl = input.href ? String(input.href).slice(0, 512) : null;
  const orgId =
    input.orgId && Number(input.orgId) > 0 ? Number(input.orgId) : null;
  const branchId =
    input.branchId && Number(input.branchId) > 0
      ? Number(input.branchId)
      : null;
  const metadata =
    input.metadata && typeof input.metadata === "object" ? input.metadata : {};

  await Promise.all(
    recipientIds.map((uid) =>
      NotificationModel.create({
        data: {
          user: uid,
          organization: orgId,
          branch: branchId,
          type,
          channel: "in_app",
          title: input.title,
          message: input.message,
          actionUrl,
          metadata,
        },
      }).catch(() => null),
    ),
  );

  return { ok: true, count: recipientIds.length, recipientIds };
}

export const Notification = {
  /**
   * Send an in-app notification to org team members (filtered by permission or explicit userIds)
   * and always including the main org owner unless `includeOwner: false`.
   */
  async send(input: NotificationSendInput): Promise<NotificationSendResult> {
    const orgId = Number(input?.orgId ?? 0);
    const title = String(input?.title ?? "").trim().slice(0, 180);
    const message = String(input?.message ?? "").trim().slice(0, 1000);
    if (!orgId || !title || !message) {
      return {
        ok: false,
        count: 0,
        recipientIds: [],
        error: "orgId, title, and message are required.",
      };
    }

    try {
      const recipients = new Set<number>();
      const includeOwner = input?.includeOwner !== false;

      if (includeOwner) {
        const org: any = await OrganizationModel.findById(orgId).catch(
          () => null,
        );
        const ownerId = Number(
          typeof org?.owner === "object" ? org?.owner?.id : org?.owner ?? 0,
        );
        if (ownerId > 0) recipients.add(ownerId);
      }

      if (Array.isArray(input?.userIds) && input.userIds.length > 0) {
        for (const uid of input.userIds) {
          const id = Number(uid);
          if (Number.isFinite(id) && id > 0) recipients.add(id);
        }
      } else {
        const requiredPerm = String(input?.permission ?? "").trim();
        const memberships = (await UserOrganizationModel.find({
          where: { organization: orgId, status: "active" },
          select: { user: true, permissions: true },
          limit: { take: 200, skip: 0 },
        }).catch(() => [])) as any[];

        for (const m of memberships ?? []) {
          const uid = Number(
            typeof m.user === "object" ? m.user?.id : m.user ?? 0,
          );
          if (!uid || uid <= 0) continue;
          if (!requiredPerm) {
            recipients.add(uid);
            continue;
          }
          const perms = parsePermissions(m.permissions);
          if (memberHasPermission(perms, requiredPerm)) {
            recipients.add(uid);
          }
        }
      }

      const excludeId = Number(input?.excludeUserId ?? 0);
      if (excludeId > 0 && recipients.size > 1) {
        recipients.delete(excludeId);
      } else if (excludeId > 0 && !includeOwner) {
        recipients.delete(excludeId);
      }

      return await createNotificationsForUsers([...recipients], {
        orgId,
        branchId: input.branchId,
        type: input.type,
        title,
        message,
        href: input.href,
        metadata: input.metadata,
      });
    } catch (err: any) {
      return {
        ok: false,
        count: 0,
        recipientIds: [],
        error: err?.message || "Failed to send notification.",
      };
    }
  },

  /** Send an in-app notification directly to one specific user. */
  toUser(
    userId: number,
    input: Omit<NotificationSendInput, "userIds" | "includeOwner" | "permission">,
  ): Promise<NotificationSendResult> {
    return this.send({
      ...input,
      userIds: [userId],
      includeOwner: false,
    });
  },

  /** Send an in-app notification directly to the organization's main owner/admin. */
  async toOrgAdmin(
    input: Omit<NotificationSendInput, "permission" | "userIds" | "includeOwner">,
  ): Promise<NotificationSendResult> {
    const orgId = Number(input?.orgId ?? 0);
    if (!orgId) {
      return {
        ok: false,
        count: 0,
        recipientIds: [],
        error: "orgId is required.",
      };
    }
    try {
      const org: any = await OrganizationModel.findById(orgId).catch(
        () => null,
      );
      const ownerId = Number(
        typeof org?.owner === "object" ? org?.owner?.id : org?.owner ?? 0,
      );
      if (!ownerId) {
        return { ok: true, count: 0, recipientIds: [] };
      }
      return await this.send({
        ...input,
        orgId,
        userIds: [ownerId],
        includeOwner: false,
      });
    } catch (err: any) {
      return {
        ok: false,
        count: 0,
        recipientIds: [],
        error: err?.message || "Failed to send org admin notification.",
      };
    }
  },

  /** Send an in-app notification to all active platform super-admins (`users.type = "admin"`). */
  async toAdmin(
    input: Omit<
      NotificationSendInput,
      "permission" | "userIds" | "includeOwner" | "orgId"
    > & { orgId?: number },
  ): Promise<NotificationSendResult> {
    const title = String(input?.title ?? "").trim().slice(0, 180);
    const message = String(input?.message ?? "").trim().slice(0, 1000);
    if (!title || !message) {
      return {
        ok: false,
        count: 0,
        recipientIds: [],
        error: "title and message are required.",
      };
    }
    try {
      const admins = (await UserModel.find({
        where: { type: "admin", status: "active" },
        select: { id: true },
        limit: { take: 100, skip: 0 },
      }).catch(() => [])) as any[];
      const recipientIds = Array.from(
        new Set(
          (admins ?? [])
            .map((a: any) => Number(a.id))
            .filter((id) => Number.isFinite(id) && id > 0),
        ),
      );
      const excludeId = Number(input?.excludeUserId ?? 0);
      const finalIds =
        excludeId > 0
          ? recipientIds.filter((id) => id !== excludeId)
          : recipientIds;
      return await createNotificationsForUsers(finalIds, {
        orgId: input.orgId ?? null,
        branchId: input.branchId,
        type: input.type,
        title,
        message,
        href: input.href,
        metadata: input.metadata,
      });
    } catch (err: any) {
      return {
        ok: false,
        count: 0,
        recipientIds: [],
        error: err?.message || "Failed to send admin notification.",
      };
    }
  },

  /** Mark a single notification as read. */
  async markRead(id: number): Promise<{ ok: boolean }> {
    const safeId = Number(id ?? 0);
    if (!safeId) return { ok: false };
    try {
      await NotificationModel.update({
        where: { id: safeId },
        data: { readAt: new Date() },
      });
      return { ok: true };
    } catch {
      return { ok: false };
    }
  },

  /** Mark all unread notifications as read for a user (optionally scoped to one org). */
  async markAllRead(userId: number, orgId?: number): Promise<{ ok: boolean }> {
    const safeUserId = Number(userId ?? 0);
    const safeOrgId = Number(orgId ?? 0);
    if (!safeUserId) return { ok: false };
    try {
      await NotificationModel.update({
        where: {
          user: safeUserId,
          ...(safeOrgId > 0 ? { organization: safeOrgId } : {}),
          readAt: null,
        },
        data: { readAt: new Date() },
      });
      return { ok: true };
    } catch {
      return { ok: false };
    }
  },

  /** Count unread notifications for a user (optionally scoped to one org). */
  async unreadCount(userId: number, orgId?: number): Promise<number> {
    const safeUserId = Number(userId ?? 0);
    const safeOrgId = Number(orgId ?? 0);
    if (!safeUserId) return 0;
    try {
      return await NotificationModel.count({
        user: safeUserId,
        ...(safeOrgId > 0 ? { organization: safeOrgId } : {}),
        readAt: null,
      });
    } catch {
      return 0;
    }
  },
};
