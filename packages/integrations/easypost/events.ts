import { createEventBus } from "xanos/server";

export interface EasypostWebhookEvent {
  orgId: number | null;
  eventId: string;
  description: string;
  carrier: string | null;
  trackingCode: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface EasypostEvents {
  status: EasypostWebhookEvent;
}

export const Easypost = createEventBus<EasypostEvents>("easypost");
