import { createEventBus } from "xanos/server";

export interface FedexWebhookEvent {
  orgId: number | null;
  trackingNumber: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface FedexEvents {
  status: FedexWebhookEvent;
}

export const Fedex = createEventBus<FedexEvents>("fedex");
