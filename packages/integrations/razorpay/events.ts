import { createEventBus } from "xanos/server";

export interface RazorpayWebhookEvent {
  orgId: number | null;
  eventType: string;
  paymentId: string | null;
  orderId: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  verified: boolean;
  raw: Record<string, any>;
}

export interface RazorpayEvents {
  event: RazorpayWebhookEvent;
}

export const Razorpay = createEventBus<RazorpayEvents>("razorpay");
