import {
  OrganizationInvitationModel,
  UserModel,
  UserOrganizationModel,
} from "../../xansql/main";

export type SendInviteEmailParams = {
  to: string;
  organizationName: string;
  branchName?: string | null;
  inviterName?: string | null;
  acceptUrl?: string;
};

export type SendInviteEmailResult = {
  ok: boolean;
  delivered: boolean;
  error?: string;
};

/** Sends a workspace invitation email through the authenticated user mail route. */
export async function sendInviteEmail(
  params: SendInviteEmailParams,
): Promise<SendInviteEmailResult> {
  try {
    const res = await fetch("/api/mail/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: params.to,
        organizationName: params.organizationName,
        branchName: params.branchName ?? undefined,
        inviterName: params.inviterName ?? undefined,
        acceptUrl:
          params.acceptUrl ??
          (typeof window !== "undefined"
            ? window.location.origin
            : "https://xanifly.com"),
      }),
    });

    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; delivered?: boolean; error?: string }
      | null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        delivered: false,
        error: data?.error || `Failed to send email (${res.status})`,
      };
    }

    return {
      ok: true,
      delivered: Boolean(data.delivered),
    };
  } catch (err) {
    return {
      ok: false,
      delivered: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

export type InviteExistingUser = {
  id: number;
  name: string | null;
  avatar: string | null;
};

/**
 * Verifies that the contact is neither already assigned to the target branch
 * nor has an active pending invitation for that same branch.
 */
export async function assertCanInviteToBranch(params: {
  organizationId: number;
  branchId: number;
  branchName: string;
  email: string | null;
  phone: string | null;
}): Promise<{ existingUser: InviteExistingUser | null }> {
  const { organizationId, branchId, branchName, email, phone } = params;
  const contactWhere = email ? { email } : phone ? { phone } : null;
  if (!contactWhere) {
    throw new Error("A valid email or phone number is required.");
  }

  const [existingUser, pendingInvites] = await Promise.all([
    UserModel.findOne({
      where: contactWhere,
      select: { id: true, name: true, avatar: true },
    }),
    OrganizationInvitationModel.find({
      where: {
        organization: organizationId,
        branch: branchId,
        status: "pending",
        ...contactWhere,
      },
      select: { id: true, expiresAt: true },
    }),
  ]);

  if (existingUser) {
    const existingMembership = await UserOrganizationModel.findOne({
      where: {
        user: Number(existingUser.id),
        organization: organizationId,
        branch: branchId,
      },
      select: { id: true, status: true },
    });
    if (existingMembership) {
      throw new Error(
        existingMembership.status === "active"
          ? `This user has already joined ${branchName}.`
          : `This user already has a ${existingMembership.status} access record in ${branchName}.`,
      );
    }
  }

  const now = Date.now();
  const hasActivePending = (pendingInvites as any[]).some(
    (inv) => new Date(inv.expiresAt).getTime() > now,
  );
  if (hasActivePending) {
    throw new Error(
      `A pending invitation already exists for ${email ?? phone} in ${branchName}.`,
    );
  }

  return {
    existingUser: existingUser
      ? {
          id: Number(existingUser.id),
          name:
            typeof existingUser.name === "string" && existingUser.name.trim()
              ? existingUser.name.trim()
              : null,
          avatar:
            typeof existingUser.avatar === "string" ? existingUser.avatar : null,
        }
      : null,
  };
}
