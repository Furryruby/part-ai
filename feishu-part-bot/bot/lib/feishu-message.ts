import { findBitableUrl } from "./bitable-url.js";

export type NormalizedFeishuInbound = {
  eventId: string | undefined;
  eventType: string | undefined;
  chatId: string;
  chatType: "p2p" | "group" | "unknown";
  messageId: string;
  messageType: string;
  text: string;
  senderId: string | undefined;
  mentionedBot: boolean;
  bitableUrl: string | undefined;
  attachments: Array<{
    fileKey: string;
    fileName?: string;
    kind: "file" | "image" | "media";
  }>;
};

type Mention = {
  key?: string;
  id?: string;
  name?: string;
  tenant_key?: string;
};

/**
 * Normalize im.message.receive_v1 (schema 2.0) into a turn-friendly shape.
 * Returns null when the payload is not a processable message event.
 */
export function normalizeInboundMessage(
  payload: Record<string, unknown>,
  botOpenId: string | undefined,
): NormalizedFeishuInbound | null {
  const header =
    payload.header && typeof payload.header === "object"
      ? (payload.header as Record<string, unknown>)
      : undefined;
  const eventType =
    (typeof header?.event_type === "string" && header.event_type) ||
    (typeof payload.type === "string" && payload.type) ||
    undefined;

  if (eventType && eventType !== "im.message.receive_v1") {
    return null;
  }

  const event =
    payload.event && typeof payload.event === "object"
      ? (payload.event as Record<string, unknown>)
      : payload;

  const message =
    event.message && typeof event.message === "object"
      ? (event.message as Record<string, unknown>)
      : undefined;
  if (!message || typeof message.message_id !== "string") {
    return null;
  }

  const chatId = typeof message.chat_id === "string" ? message.chat_id : "";
  if (!chatId) {
    return null;
  }

  const chatTypeRaw =
    typeof message.chat_type === "string" ? message.chat_type : "";
  const chatType: NormalizedFeishuInbound["chatType"] =
    chatTypeRaw === "p2p" || chatTypeRaw === "group" ? chatTypeRaw : "unknown";

  const messageType =
    typeof message.message_type === "string" ? message.message_type : "unknown";
  const mentions = Array.isArray(message.mentions)
    ? (message.mentions as Mention[])
    : [];

  const rawContent =
    typeof message.content === "string" ? message.content : "{}";
  let text = "";
  let attachments: NormalizedFeishuInbound["attachments"] = [];

  try {
    const content = JSON.parse(rawContent) as Record<string, unknown>;
    if (typeof content.text === "string") {
      text = stripMentionPlaceholders(content.text, mentions);
    }
    if (messageType === "file" && typeof content.file_key === "string") {
      attachments = [
        {
          fileKey: content.file_key,
          fileName:
            typeof content.file_name === "string" ? content.file_name : undefined,
          kind: "file",
        },
      ];
    }
    if (messageType === "image" && typeof content.image_key === "string") {
      attachments = [{ fileKey: content.image_key, kind: "image" }];
    }
    if (messageType === "media" && typeof content.file_key === "string") {
      attachments = [
        {
          fileKey: content.file_key,
          fileName:
            typeof content.file_name === "string" ? content.file_name : undefined,
          kind: "media",
        },
      ];
    }
  } catch {
    text = rawContent;
  }

  const sender =
    event.sender && typeof event.sender === "object"
      ? (event.sender as Record<string, unknown>)
      : undefined;
  const senderIdObj =
    sender?.sender_id && typeof sender.sender_id === "object"
      ? (sender.sender_id as Record<string, unknown>)
      : undefined;
  const senderId =
    (typeof senderIdObj?.open_id === "string" && senderIdObj.open_id) ||
    (typeof senderIdObj?.user_id === "string" && senderIdObj.user_id) ||
    undefined;

  const mentionedBot =
    chatType === "p2p" ||
    mentions.some((m) => {
      if (!m.id) {
        return false;
      }
      if (botOpenId) {
        return m.id === botOpenId;
      }
      // Without FEISHU_BOT_OPEN_ID, treat any @mention in a group as targeting the bot.
      return true;
    });

  return {
    eventId:
      (typeof header?.event_id === "string" && header.event_id) || undefined,
    eventType,
    chatId,
    chatType,
    messageId: message.message_id,
    messageType,
    text: text.trim(),
    senderId,
    mentionedBot,
    bitableUrl: findBitableUrl(text),
    attachments,
  };
}

function stripMentionPlaceholders(text: string, mentions: Mention[]): string {
  let out = text;
  for (const mention of mentions) {
    if (mention.key) {
      out = out.split(mention.key).join("").trim();
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

export function formatInboundPrompt(inbound: NormalizedFeishuInbound): string {
  const lines = [
    "A Feishu colleague sent a message. Align requirements in chat; write structured results to a bitable.",
    "",
    `chat_id: ${inbound.chatId}`,
    `chat_type: ${inbound.chatType}`,
    `message_id: ${inbound.messageId}`,
    `message_type: ${inbound.messageType}`,
  ];
  if (inbound.senderId) {
    lines.push(`sender_id: ${inbound.senderId}`);
  }
  if (inbound.bitableUrl) {
    lines.push(`bitable_url: ${inbound.bitableUrl}`);
  }
  if (inbound.attachments.length > 0) {
    lines.push("attachments:");
    for (const file of inbound.attachments) {
      lines.push(
        `- ${file.kind} file_key=${file.fileKey}${file.fileName ? ` name=${file.fileName}` : ""}`,
      );
    }
  }
  lines.push("", "User message:", inbound.text || "(no text; see attachments)");
  return lines.join("\n");
}
