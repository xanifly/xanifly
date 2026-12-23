import { createEventBus } from "xanos/server";

export interface PaypalWebhookEvent {
  orgId: number | null;
  eventId: string;
  eventType: string;
  resourceId: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface PaypalEvents {
  event: PaypalWebhookEvent;
}

export const Paypal = createEventBus<PaypalEvents>("paypal");
