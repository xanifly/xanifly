import { createEventBus } from "xanos/server";

export interface DhlWebhookEvent {
  orgId: number | null;
  trackingNumber: string | null;
  status: string;
  description: string | null;
  raw: Record<string, any>;
}

export interface DhlEvents {
  status: DhlWebhookEvent;
}

export const Dhl = createEventBus<DhlEvents>("dhl");
