import { createEventBus } from "xanos/server";

export type PaperflyShipmentStatus =
  | "pending"
  | "in_transit"
  | "delivered"
  | "cancelled"
  | "returned"
  | "hold"
  | "unknown";

export interface PaperflyWebhookEvent {
  orgId: number | null;
  referenceNumber: string | null;
  trackingNumber: string | null;
  status: PaperflyShipmentStatus;
  rawStatus: string;
  raw: Record<string, any>;
}

export interface PaperflyEvents {
  status: PaperflyWebhookEvent;
}

export const Paperfly = createEventBus<PaperflyEvents>("paperfly");
