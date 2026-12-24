import { context } from "xanix";
import { Auth } from "@/auth/session";
import { handleXanosAIRequest } from "@/lib/xanos-ai/serve";
import { canUserAccessOrg } from "@/workspace-ai/authGuard";
// Ensure the dock Workspace AI instance ("workspace") is registered on the server.
import "@/workspace-ai/workspaceAI";

/**
 * Single built-in route handling all `XanosAI` instances across apps & integrations.
 * Enforces authentication and organization membership when `orgId` is supplied.
 */
export async function POST() {
  const user = Auth.data();
  const req = context().request;

  // Verify org membership on authenticated workspace requests before running any AI/tool
  if (user) {
    try {
      const cloned = (await req.clone().json().catch(() => ({}))) as Record<
        string,
        any
      >;
      const id = String(cloned?.id ?? "").trim();
      const orgId = Number(cloned?.info?.orgId ?? cloned?.orgId ?? 0);
      if (id === "workspace" && orgId <= 0) {
        return Response.json(
          { ok: false, error: "orgId is required." },
          { status: 400 },
        );
      }
      if (orgId > 0) {
        const allowed = await canUserAccessOrg(user.id, orgId);
        if (!allowed) {
          return Response.json(
            { ok: false, error: "Forbidden: no access to this organization." },
            { status: 403 },
          );
        }
      }
    } catch {
      // let handleXanosAIRequest return clean 400/500
    }
  }

  return handleXanosAIRequest(req, {
    isAuthenticated: Boolean(user),
  });
}
