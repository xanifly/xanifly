import { createEventBus } from "xanos/server";

export interface ShippoWebhookEvent {
  orgId: number | null;
  event: string;
  carrier: string | null;
  trackingNumber: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface ShippoEvents {
  status: ShippoWebhookEvent;
}

export const Shippo = createEventBus<ShippoEvents>("shippo");
