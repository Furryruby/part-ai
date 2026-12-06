import {
  defineChannel,
  POST,
  publicEndpoint,
} from "@grok/agent-sdk/channels";
import * as z from "zod/v4";
import { replyTextMessage } from "../lib/feishu-api.js";
import { readFeishuEnv } from "../lib/feishu-env.js";
import {
  formatInboundPrompt,
  normalizeInboundMessage,
} from "../lib/feishu-message.js";
import {
  parseFeishuBody,
  verifyFeishuSignature,
  verifyVerificationToken,
} from "../lib/feishu-verify.js";

export type FeishuChannelState = {
  chatId: string;
  messageId: string;
};

const DEDUPE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Feishu event subscription HTTP callback.
 *
 * Deployed path shape (after alias URL):
 *   POST /v1/channels/feishu/events
 *
 * Auth: publicEndpoint (Feishu cannot send Agent alias headers). The handler
 * checks Verification Token and optional Encrypt Key signature itself.
 *
 * Hosting note: Cursor Deployed Agents answer custom routes with empty 202
 * before the handler runs, so Feishu URL verification (needs challenge in the
 * response body) may require a thin sync relay until the platform supports
 * synchronous challenge responses. Local `serve` returns the handler Response.
 */
export default defineChannel<FeishuChannelState>({
  auth: [publicEndpoint()],
  state: { chatId: "", messageId: "" },
  routes: [
    POST("/events", {
      description: "Feishu event subscription HTTP callback",
      bodySchema: z.unknown(),
      handler: async (request, { body, send, waitUntil, host }) => {
        const rawBody = await readRawBody(request, body);
        const creds = readFeishuEnv();

        if (creds.encryptKey) {
          const ok = verifyFeishuSignature({
            timestamp: request.headers.get("x-lark-request-timestamp"),
            nonce: request.headers.get("x-lark-request-nonce"),
            encryptKey: creds.encryptKey,
            rawBody,
            signature: request.headers.get("x-lark-signature"),
          });
          if (!ok) {
            // Drop silently on publicEndpoint (provider retries otherwise).
            return new Response(null, { status: 202 });
          }
        }

        const parsed = parseFeishuBody(rawBody, creds.encryptKey);
        if (parsed.kind === "invalid") {
          return new Response(null, { status: 202 });
        }

        if (parsed.kind === "url_verification") {
          if (!verifyVerificationToken(parsed.token, creds.verificationToken)) {
            return new Response(null, { status: 202 });
          }
          // Local serve returns this body. Hosted custom routes force empty 202.
          return Response.json({ challenge: parsed.challenge });
        }

        if (!verifyVerificationToken(parsed.token, creds.verificationToken)) {
          return new Response(null, { status: 202 });
        }

        const inbound = normalizeInboundMessage(parsed.payload, creds.botOpenId);
        if (!inbound) {
          return new Response(null, { status: 202 });
        }

        // Group chats require @bot (p2p always accepted).
        if (inbound.chatType === "group" && !inbound.mentionedBot) {
          return new Response(null, { status: 202 });
        }

        const dedupeKey = `feishu:event:${inbound.eventId ?? inbound.messageId}`;
        const prior = await host.kv.get(dedupeKey);
        if (prior) {
          return new Response(null, { status: 202 });
        }
        await host.kv.put(dedupeKey, {
          seenAt: Date.now(),
          exp: Date.now() + DEDUPE_TTL_MS,
          messageId: inbound.messageId,
        });

        waitUntil(
          send(formatInboundPrompt(inbound), {
            continuationToken: `feishu:chat:${inbound.chatId}`,
            admission: "coalesce",
            state: {
              chatId: inbound.chatId,
              messageId: inbound.messageId,
            },
            title: `Feishu ${inbound.chatType} ${inbound.chatId}`,
            workspaceFiles: {
              "feishu-inbound.json": JSON.stringify(inbound, null, 2),
            },
          }),
        );

        return new Response(null, { status: 202 });
      },
    }),
  ],
  events: {
    async "message.completed"(event, channel) {
      if (event.data.finishReason === "tool_call" || event.data.text === "") {
        return;
      }
      const chatId = channel.state.chatId;
      if (!chatId) {
        return;
      }
      // Keep chat replies short; structured results belong in bitable tools.
      const text = truncate(event.data.text, 3500);
      await replyTextMessage({
        chatId,
        text,
        replyToMessageId: channel.state.messageId || undefined,
      });
    },
  },
});

async function readRawBody(request: Request, body: unknown): Promise<string> {
  try {
    const text = await request.clone().text();
    if (text) {
      return text;
    }
  } catch {
    // Fall through to re-serialize validated body.
  }
  if (typeof body === "string") {
    return body;
  }
  return JSON.stringify(body ?? {});
}

function truncate(text: string, max: number): string {
  if (text.length <= max) {
    return text;
  }
  return `${text.slice(0, max - 1)}…`;
}
