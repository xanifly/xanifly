import { createEventBus } from "xanos/server";

export interface AramexWebhookEvent {
  orgId: number | null;
  waybillNumber: string | null;
  status: string;
  raw: Record<string, any>;
}

export interface AramexEvents {
  status: AramexWebhookEvent;
}

export const Aramex = createEventBus<AramexEvents>("aramex");
