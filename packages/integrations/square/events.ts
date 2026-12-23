import { createEventBus } from "xanos/server";

export interface SquareWebhookEvent {
  orgId: number | null;
  eventId: string;
  eventType: string;
  paymentId: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface SquareEvents {
  event: SquareWebhookEvent;
}

export const Square = createEventBus<SquareEvents>("square");
