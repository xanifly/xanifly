import { createEventBus } from "xanos/server";

export type CourierShipmentStatus =
  | "pending"
  | "in_transit"
  | "delivered"
  | "partial_delivered"
  | "cancelled"
  | "returned"
  | "hold"
  | "unknown";

export interface SteadfastWebhookEvent {
  orgId: number | null;
  notificationType: string;
  consignmentId: string | null;
  invoice: string | null;
  trackingCode: string | null;
  status: CourierShipmentStatus;
  rawStatus: string;
  codAmount: number | null;
  deliveryCharge: number | null;
  message: string | null;
  raw: Record<string, any>;
}

export interface SteadfastEvents {
  status: SteadfastWebhookEvent;
}

export const Steadfast = createEventBus<SteadfastEvents>("steadfast");
