import { createEventBus } from "xanos/server";

export type EcourierShipmentStatus =
  | "pending"
  | "in_transit"
  | "delivered"
  | "cancelled"
  | "returned"
  | "hold"
  | "unknown";

export interface EcourierWebhookEvent {
  orgId: number | null;
  ecr: string | null;
  productId: string | null;
  status: EcourierShipmentStatus;
  rawStatus: string;
  comment: string | null;
  raw: Record<string, any>;
}

export interface EcourierEvents {
  status: EcourierWebhookEvent;
}

export const Ecourier = createEventBus<EcourierEvents>("ecourier");
