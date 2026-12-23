import { createEventBus } from "xanos/server";

export type SslCommerzPaymentStatus =
  | "valid"
  | "validated"
  | "failed"
  | "cancelled"
  | "unattempted"
  | "unknown";

export interface SslCommerzPaymentEvent {
  orgId: number | null;
  tranId: string;
  valId: string | null;
  amount: number | null;
  currency: string;
  status: SslCommerzPaymentStatus;
  verified: boolean;
  raw: Record<string, any>;
}

export interface SslCommerzEvents {
  payment: SslCommerzPaymentEvent;
}

/**
 * One-way typed event bus for SSLCommerz server-to-server IPN.
 *
 * Apps subscribe like:
 *   import { SslCommerz } from "@xanos/sslcommerz/events";
 *   SslCommerz.on("payment", async (event) => { ... });
 */
export const SslCommerz = createEventBus<SslCommerzEvents>("sslcommerz");
