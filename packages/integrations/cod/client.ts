import { OrganizationIntegrationModel } from "xanos";

export type CodSettings = {
  enabled: boolean;
  extraFee: number;
  maxOrderAmount: number | null;
  instructions: string;
};

export async function getCodSettings(orgId: number): Promise<CodSettings | null> {
  const conn: any = await OrganizationIntegrationModel.findOne({
    where: { organization: orgId, integration: "cod", status: "active" },
  });
  if (!conn) return null;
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
  const extraFee = Number(parsed.extraFee ?? 0);
  const maxRaw = parsed.maxOrderAmount;
  const maxOrderAmount =
    maxRaw !== undefined && maxRaw !== "" && Number(maxRaw) > 0
      ? Number(maxRaw)
      : null;
  return {
    enabled: true,
    extraFee: Number.isFinite(extraFee) ? extraFee : 0,
    maxOrderAmount,
    instructions: String(parsed.instructions ?? ""),
  };
}
