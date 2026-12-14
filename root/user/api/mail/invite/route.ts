import { context } from "xanix";
import { xv } from "xanv";
import { Auth } from "@/auth/session";
import { Mail } from "@/lib/Mail";

const inviteEmailSchema = xv.object({
  to: xv.string().email(),
  organizationName: xv.string().min(1),
  branchName: xv.string().optional(),
  inviterName: xv.string().optional(),
  acceptUrl: xv.string().optional(),
});

export async function POST() {
  const ctx = context();
  const user = Auth.data();
  if (!user) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const raw = await ctx.body<{
      to?: string;
      organizationName?: string;
      branchName?: string | null;
      inviterName?: string | null;
      acceptUrl?: string;
    }>();

    const parsed = inviteEmailSchema.parse({
      to: (raw?.to ?? "").trim().toLowerCase(),
      organizationName: (raw?.organizationName ?? "").trim(),
      branchName: raw?.branchName?.trim() || undefined,
      inviterName: raw?.inviterName?.trim() || undefined,
      acceptUrl: raw?.acceptUrl?.trim() || undefined,
    })!;

    const res = await Mail.sendOrganizationInvitation({
      to: parsed.to,
      organizationName: parsed.organizationName,
      branchName: parsed.branchName ?? null,
      inviterName: parsed.inviterName ?? user.name ?? user.email ?? "Owner",
      acceptUrl: parsed.acceptUrl || "https://xanifly.com",
    });

    return Response.json({ ok: true, delivered: res.delivered });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send email",
      },
      { status: 400 },
    );
  }
}
