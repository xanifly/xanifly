import { createEventBus } from "xanos/server";

export interface PaddleWebhookEvent {
  orgId: number | null;
  eventId: string;
  eventType: string;
  transactionId: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  verified: boolean;
  raw: Record<string, any>;
}

export interface PaddleEvents {
  event: PaddleWebhookEvent;
}

export const Paddle = createEventBus<PaddleEvents>("paddle");
