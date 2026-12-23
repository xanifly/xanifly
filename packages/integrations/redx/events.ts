import { createEventBus } from "xanos/server";

export type RedxShipmentStatus =
  | "pending"
  | "in_transit"
  | "delivered"
  | "partial_delivered"
  | "cancelled"
  | "returned"
  | "hold"
  | "unknown";

export interface RedxWebhookEvent {
  orgId: number | null;
  trackingNumber: string | null;
  invoiceNumber: string | null;
  status: RedxShipmentStatus;
  rawStatus: string;
  messageEn: string | null;
  messageBn: string | null;
  raw: Record<string, any>;
}

export interface RedxEvents {
  status: RedxWebhookEvent;
}

export const Redx = createEventBus<RedxEvents>("redx");
