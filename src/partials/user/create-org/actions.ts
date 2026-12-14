import { server } from "xanix";
import { Auth } from "@/auth/session";
import { Mail } from "@/lib/Mail";

export const sendOrganizationInviteEmailAction = server(
  async (params?: {
    to?: string;
    organizationName?: string;
    branchName?: string | null;
    inviterName?: string | null;
    acceptUrl?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const user = Auth.data();
    if (!user) {
      return { ok: false, error: "Unauthorized" };
    }

    const to = params?.to?.trim();
    const organizationName = params?.organizationName?.trim();
    const acceptUrl = params?.acceptUrl?.trim();
    if (!to || !organizationName || !acceptUrl) {
      return { ok: false, error: "Missing required invitation fields" };
    }

    try {
      await Mail.sendOrganizationInvitation({
        to,
        organizationName,
        branchName: params?.branchName ?? null,
        inviterName: params?.inviterName ?? null,
        acceptUrl,
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to send invitation email",
      };
    }
  },
);
