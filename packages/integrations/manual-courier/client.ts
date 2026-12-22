import { OrganizationIntegrationModel } from "xanos";

export type ManualCourierConfig = {
  courierName: string;
  contactPhone?: string;
  trackingUrlTemplate?: string;
  notes?: string;
};

export function buildManualTrackingUrl(
  template: string | undefined,
  trackingNumber: string,
): string | null {
  const cleanTemplate = String(template ?? "").trim();
  const cleanTracking = String(trackingNumber ?? "").trim();
  if (!cleanTemplate || !cleanTracking) return null;
  if (cleanTemplate.includes("{{tracking_id}}")) {
    return cleanTemplate.replace(
      /\{\{tracking_id\}\}/g,
      encodeURIComponent(cleanTracking),
    );
  }
  return `${cleanTemplate.replace(/\/$/, "")}/${encodeURIComponent(cleanTracking)}`;
}

export async function getManualCouriers(
  orgId: number,
): Promise<Array<{ id: number; label: string } & ManualCourierConfig>> {
  const rows: any[] = await OrganizationIntegrationModel.find({
    where: {
      organization: orgId,
      integration: "manual_courier",
      status: "active",
    },
  });
  return (rows ?? []).map((row) => {
    let parsed: Record<string, any> = {};
    if (typeof row.config === "string" && row.config.trim()) {
      try {
        parsed = JSON.parse(row.config) as Record<string, any>;
      } catch {
        parsed = {};
      }
    } else if (row.config && typeof row.config === "object") {
      parsed = row.config as Record<string, any>;
    }
    return {
      id: Number(row.id),
      label: String(row.label ?? parsed.courierName ?? "Custom Courier"),
      courierName: String(parsed.courierName ?? row.label ?? "Custom Courier"),
      contactPhone: parsed.contactPhone
        ? String(parsed.contactPhone)
        : undefined,
      trackingUrlTemplate: parsed.trackingUrlTemplate
        ? String(parsed.trackingUrlTemplate)
        : undefined,
      notes: parsed.notes ? String(parsed.notes) : undefined,
    };
  });
}
