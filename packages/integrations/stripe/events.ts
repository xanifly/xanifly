import { createEventBus } from "xanos/server";

export interface StripeWebhookEvent {
  orgId: number | null;
  eventId: string;
  eventType: string;
  objectId: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  verified: boolean;
  raw: Record<string, any>;
}

export interface StripeEvents {
  event: StripeWebhookEvent;
}

export const Stripe = createEventBus<StripeEvents>("stripe");
