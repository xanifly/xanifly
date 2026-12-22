import { context } from "xanix";
import { handleTelegramWebhookRequest } from "../../../../webhook";

export async function POST() {
  return handleTelegramWebhookRequest(context().request);
}
