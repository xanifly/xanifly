import { OrganizationIntegrationModel } from "xanos";

export type SmtpEncryption = "tls" | "ssl" | "none";

export type OrgEmailSmtpConfig = {
  host: string;
  port: number;
  encryption: SmtpEncryption;
  username: string;
  password: string;
  fromEmail: string;
  fromName?: string;
  imapHost?: string;
  imapPort?: number;
};

export async function getOrgEmailConfig(orgId: number): Promise<
  | { ok: true; config: OrgEmailSmtpConfig }
  | { ok: false; error: string }
> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "email", status: "active" },
  });
  if (!conn) {
    return {
      ok: false,
      error: "No active Business Email (SMTP) connection found for this organization.",
    };
  }
  let parsed: Record<string, any> = {};
  if (typeof conn.config === "string" && conn.config.trim()) {
    try {
      parsed = JSON.parse(conn.config) as Record<string, any>;
    } catch {
      parsed = {};
    }
  } else if (conn.config && typeof conn.config === "object") {
    parsed = conn.config as Record<string, any>;
  }
  const host = String(parsed.host ?? "").trim();
  const port = Number(parsed.port ?? 587) || 587;
  const encryption: SmtpEncryption =
    parsed.encryption === "ssl" || parsed.encryption === "none"
      ? parsed.encryption
      : "tls";
  const username = String(parsed.username ?? "").trim();
  const password = String(parsed.password ?? parsed.secret ?? "").trim();
  const fromEmail = String(parsed.fromEmail ?? username).trim();
  if (!host || !username || !password || !fromEmail) {
    return {
      ok: false,
      error: "SMTP credentials are incomplete. Please reconnect.",
    };
  }
  return {
    ok: true,
    config: {
      host,
      port,
      encryption,
      username,
      password,
      fromEmail,
      fromName: parsed.fromName ? String(parsed.fromName).trim() : undefined,
      imapHost: parsed.imapHost ? String(parsed.imapHost).trim() : undefined,
      imapPort: parsed.imapPort ? Number(parsed.imapPort) || undefined : undefined,
    },
  };
}
