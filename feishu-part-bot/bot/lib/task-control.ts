/**
 * Control-center (Tasks) table access for Automations one-shot runs.
 *
 * P0: stubs + clear TODOs. P1: wire real bitable record get/update using
 * FEISHU_CONTROL_BITABLE_URL + listBitableRecords / future get-by-id.
 */

import { parseBitableUrl, type BitableRef } from "./bitable-url.js";
import { listBitableRecords, replyTextMessage } from "./feishu-api.js";
import { readFeishuEnv } from "./feishu-env.js";

export type TaskStatus = "queued" | "running" | "done" | "error" | "unknown";

export type ControlTask = {
  taskId: string;
  status: TaskStatus;
  chatId?: string;
  messageId?: string;
  userText?: string;
  bitableUrl?: string;
  resultSummary?: string;
  rawFields?: Record<string, unknown>;
  /** True when row came from stub, not live API. */
  stub: boolean;
};

export type ControlTableConfig = {
  bitableUrl: string;
  ref: BitableRef;
};

const CONTROL_URL_ENV = "FEISHU_CONTROL_BITABLE_URL";

/** Field name conventions for the Tasks table (adjust when real schema lands). */
export const TASK_FIELD = {
  status: "status",
  chatId: "chat_id",
  messageId: "message_id",
  userText: "user_text",
  bitableUrl: "bitable_url",
  resultSummary: "result_summary",
} as const;

export function readControlTableConfig(
  env: NodeJS.ProcessEnv = process.env,
): { ok: true; config: ControlTableConfig } | { ok: false; error: string } {
  const bitableUrl = env[CONTROL_URL_ENV]?.trim() ?? "";
  if (!bitableUrl) {
    return {
      ok: false,
      error: `Missing ${CONTROL_URL_ENV}. Set it in Automation Secrets to the control-center bitable URL (?table= required).`,
    };
  }
  const ref = parseBitableUrl(bitableUrl);
  if (!ref?.appToken || !ref.tableId) {
    return {
      ok: false,
      error: `${CONTROL_URL_ENV} must be a feishu bitable URL with app token and ?table=...`,
    };
  }
  return { ok: true, config: { bitableUrl, ref } };
}

function fieldString(
  fields: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const value = fields?.[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  // Feishu text fields sometimes arrive as [{ text, type }]
  if (Array.isArray(value) && value[0] && typeof value[0] === "object") {
    const text = (value[0] as { text?: string }).text;
    if (typeof text === "string" && text.trim()) return text.trim();
  }
  return undefined;
}

function asStatus(raw: string | undefined): TaskStatus {
  if (
    raw === "queued" ||
    raw === "running" ||
    raw === "done" ||
    raw === "error"
  ) {
    return raw;
  }
  return raw ? "unknown" : "unknown";
}

/**
 * Load one Tasks row by record id.
 *
 * TODO(P1): replace list-scan with
 * GET /bitable/v1/apps/{app_token}/tables/{table_id}/records/{record_id}
 * once added to feishu-api.ts (getBitableRecord).
 */
export async function loadControlTask(
  taskId: string,
): Promise<
  | { ok: true; task: ControlTask }
  | { ok: false; error: string; stubTask?: ControlTask }
> {
  const trimmed = taskId.trim();
  if (!trimmed) {
    return { ok: false, error: "task_id is empty" };
  }

  const configResult = readControlTableConfig();
  if (!configResult.ok) {
    // Soft stub so Automation smoke can proceed without the control table.
    return {
      ok: false,
      error: configResult.error,
      stubTask: {
        taskId: trimmed,
        status: "queued",
        stub: true,
        userText: undefined,
      },
    };
  }

  const { ref } = configResult.config;
  // TODO(P1): getBitableRecord({ appToken, tableId, recordId: trimmed })
  const listed = await listBitableRecords({
    appToken: ref.appToken,
    tableId: ref.tableId!,
    pageSize: 100,
  });

  if (!listed.ok) {
    return {
      ok: false,
      error: `list_tasks_failed: ${listed.error}`,
      stubTask: { taskId: trimmed, status: "unknown", stub: true },
    };
  }

  const match = (listed.data.items ?? []).find(
    (item) => item.record_id === trimmed,
  );
  if (!match) {
    return {
      ok: false,
      error: `task_not_found: ${trimmed} (scanned one page only; TODO paginate or get-by-id)`,
      stubTask: { taskId: trimmed, status: "unknown", stub: true },
    };
  }

  const fields = match.fields ?? {};
  return {
    ok: true,
    task: {
      taskId: trimmed,
      status: asStatus(fieldString(fields, TASK_FIELD.status)),
      chatId: fieldString(fields, TASK_FIELD.chatId),
      messageId: fieldString(fields, TASK_FIELD.messageId),
      userText: fieldString(fields, TASK_FIELD.userText),
      bitableUrl: fieldString(fields, TASK_FIELD.bitableUrl),
      resultSummary: fieldString(fields, TASK_FIELD.resultSummary),
      rawFields: fields,
      stub: false,
    },
  };
}

/**
 * Persist task status / summary back to the control table.
 *
 * TODO(P1): implement bitable record update API in feishu-api.ts and call it here.
 * Do not invent writes in P0.
 */
export async function updateControlTask(
  taskId: string,
  patch: {
    status?: TaskStatus;
    resultSummary?: string;
  },
): Promise<{ ok: true; stub: true } | { ok: false; error: string }> {
  const creds = readFeishuEnv();
  if (!creds.appId || !creds.appSecret) {
    return {
      ok: false,
      error:
        "Missing FEISHU_APP_ID / FEISHU_APP_SECRET in Automation Secrets (names only reported).",
    };
  }

  // P0 stub: acknowledge without writing.
  console.info(
    JSON.stringify({
      event: "update_control_task_stub",
      taskId,
      patch,
      todo: "Implement updateBitableRecord and map TASK_FIELD.*",
    }),
  );
  return { ok: true, stub: true };
}

/**
 * Optional short Feishu chat reply when chat/message ids are known.
 *
 * Use ONLY for business results or errors (冲突列表、草稿链接、失败原因).
 * NEVER send placeholder ack text such as "ack: received task…".
 * `run_task` must not call this for intake acknowledgement.
 */
export async function maybeReplyTaskResult(args: {
  chatId?: string;
  messageId?: string;
  text: string;
}): Promise<{ ok: boolean; detail: string }> {
  const trimmed = args.text.trim();
  if (!trimmed) {
    return { ok: false, detail: "empty_reply_text" };
  }
  if (/^feishu-part-bot:\s*ack:/i.test(trimmed) || /^ack:\s*received task/i.test(trimmed)) {
    return { ok: false, detail: "ack_placeholder_forbidden" };
  }
  if (!args.chatId && !args.messageId) {
    return { ok: false, detail: "no_chat_or_message_id" };
  }
  if (!args.chatId) {
    return { ok: false, detail: "chat_id_required_for_reply_helper" };
  }
  const result = await replyTextMessage({
    chatId: args.chatId,
    text: trimmed,
    replyToMessageId: args.messageId,
  });
  if (!result.ok) {
    return { ok: false, detail: result.error };
  }
  return { ok: true, detail: result.data.message_id ?? "sent" };
}

/** @deprecated Use maybeReplyTaskResult — ack placeholders are forbidden. */
export async function maybeReplyTaskAck(args: {
  chatId?: string;
  messageId?: string;
  text: string;
}): Promise<{ ok: boolean; detail: string }> {
  return maybeReplyTaskResult(args);
}
