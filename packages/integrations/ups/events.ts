import { createEventBus } from "xanos/server";

export interface UpsWebhookEvent {
  orgId: number | null;
  trackingNumber: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface UpsEvents {
  status: UpsWebhookEvent;
}

export const Ups = createEventBus<UpsEvents>("ups");
