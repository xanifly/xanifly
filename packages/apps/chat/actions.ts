import { server } from "xanix";
import { OrganizationIntegrationModel } from "xanos";
import { sendFacebookMessage, sendFacebookTyping } from "@xanos/facebook/events";
import { ChatConversationModel } from "./db";

function extractPageId(conv: any): string | null {
  const sourceId = String(conv?.sourceId ?? "").trim();
  if (sourceId) return sourceId;
  const sourceLabel = String(conv?.sourceLabel ?? "");
  const pageMatch = sourceLabel.match(/^Page\s+(\d+)$/i);
  return pageMatch?.[1] ?? null;
}

export type ChatIntegrationSource = {
  id: number;
  integration: string;
  identifier: string;
  label: string;
  logo: string | null;
};

/**
 * Returns safe display metadata (name + logo) for connected integrations in an org,
 * so the inbox always displays real Page names & logos even for older conversations.
 */
export const getChatIntegrationSources = server(
  async (args?: { orgId?: number }): Promise<ChatIntegrationSource[]> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return [];
    const rows = await OrganizationIntegrationModel.find({
      where: { organization: orgId, status: "active" },
    });
    return rows.map((row: any) => {
      let parsedConfig: Record<string, any> = {};
      if (typeof row.config === "string" && row.config.trim()) {
        try {
          parsedConfig = JSON.parse(row.config) as Record<string, any>;
        } catch {
          parsedConfig = {};
        }
      } else if (row.config && typeof row.config === "object") {
        parsedConfig = row.config as Record<string, any>;
      }
      const label =
        (typeof row.label === "string" && row.label.trim()) ||
        (typeof parsedConfig.pageName === "string" &&
          parsedConfig.pageName.trim()) ||
        String(row.identifier ?? "");
      const logo =
        (typeof row.logo === "string" && row.logo.trim()) ||
        (typeof parsedConfig.pictureUrl === "string" &&
          parsedConfig.pictureUrl.trim()) ||
        null;
      return {
        id: Number(row.id),
        integration: String(row.integration ?? ""),
        identifier: String(row.identifier ?? ""),
        label,
        logo,
      };
    });
  },
);

export const sendOutboundChatMessage = server(
  async (args?: {
    conversationId?: number;
    text?: string;
  }): Promise<{ ok: true; messageId?: string } | { ok: false; error: string }> => {
    try {
      const conversationId = Number(args?.conversationId ?? 0);
      const text = String(args?.text ?? "");
      if (!conversationId || !text.trim()) {
        return { ok: false, error: "Missing conversationId or text." };
      }

      const conv: any = await ChatConversationModel.findById(conversationId);
      if (!conv) {
        return { ok: false, error: "Conversation not found." };
      }

      const channel = String(conv.channel ?? "");
      if (channel !== "messenger") {
        // Other channels are not wired yet — local DB save still succeeds.
        return { ok: true };
      }

      const recipientId = String(conv.contactHandle ?? "").trim();
      if (!recipientId) {
        return {
          ok: false,
          error: "Missing Messenger recipient ID (contactHandle).",
        };
      }

      const pageId = extractPageId(conv);

      return await sendFacebookMessage({
        orgId: Number(conv.organization?.id ?? conv.organization),
        pageId,
        recipientId,
        text,
      });
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to deliver outbound reply.",
      };
    }
  },
);

export const sendChatTypingAction = server(
  async (args?: {
    conversationId?: number;
    action?: "typing_on" | "typing_off" | "mark_seen";
  }): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const conversationId = Number(args?.conversationId ?? 0);
      const action = args?.action ?? "typing_on";
      if (!conversationId) return { ok: false, error: "Missing conversationId." };

      const conv: any = await ChatConversationModel.findById(conversationId);
      if (!conv || String(conv.channel ?? "") !== "messenger") {
        return { ok: true };
      }

      const recipientId = String(conv.contactHandle ?? "").trim();
      if (!recipientId) return { ok: true };

      const pageId = extractPageId(conv);

      return await sendFacebookTyping({
        orgId: Number(conv.organization?.id ?? conv.organization),
        pageId,
        recipientId,
        action,
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to send typing action.",
      };
    }
  },
);
