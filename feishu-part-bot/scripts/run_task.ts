#!/usr/bin/env node
/**
 * One-shot task entry for Cursor Automations (NOT a long-lived serve).
 *
 * Usage:
 *   npm run run-task -- --task-id <id>
 *   npx --yes tsx scripts/run_task.ts --task-id <id>
 *
 * Env (values from Automation Secrets only):
 *   FEISHU_APP_ID, FEISHU_APP_SECRET (required for live Feishu calls)
 *   FEISHU_CONTROL_BITABLE_URL (control-center Tasks table; optional for P0 stub)
 *
 * Never logs secret values.
 */

import { readFeishuEnv, FEISHU_ENV } from "../bot/lib/feishu-env.js";
import {
  loadControlTask,
  updateControlTask,
} from "../bot/lib/task-control.js";

export type RunTaskResult = {
  ok: boolean;
  taskId: string;
  mode: "live" | "stub";
  steps: string[];
  error?: string;
};

function parseArgs(argv: string[]): {
  taskId: string | undefined;
  userText: string | undefined;
  chatId: string | undefined;
  messageId: string | undefined;
  dryRun: boolean;
  help: boolean;
} {
  let taskId: string | undefined;
  let userText: string | undefined;
  let chatId: string | undefined;
  let messageId: string | undefined;
  let dryRun = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") help = true;
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--task-id" || arg === "--task_id") {
      taskId = argv[++i];
    } else if (arg.startsWith("--task-id=")) {
      taskId = arg.slice("--task-id=".length);
    } else if (arg === "--user-text") {
      userText = argv[++i];
    } else if (arg === "--chat-id") {
      chatId = argv[++i];
    } else if (arg === "--message-id") {
      messageId = argv[++i];
    }
  }

  return { taskId, userText, chatId, messageId, dryRun, help };
}

function printHelp(): void {
  console.log(`run_task — one-shot Feishu control-center worker

Usage:
  npx --yes tsx scripts/run_task.ts --task-id <record_id> [options]

Options:
  --task-id <id>       Control-center Tasks record id (required)
  --user-text <text>   Optional override when table row missing (P0)
  --chat-id <id>       Optional Feishu chat id for ack reply
  --message-id <id>    Optional message id to reply to
  --dry-run            Skip status side effects (never sends chat ack)
  -h, --help           Show help

Notes:
  Does not send Feishu "ack: received task" chat placeholders.
  Business/error chat replies are for the Automation agent after domain work.

Env (names only; set in Cursor Automation Secrets):
  ${FEISHU_ENV.appId}, ${FEISHU_ENV.appSecret}
  FEISHU_CONTROL_BITABLE_URL
`);
}

export async function runTask(input: {
  taskId: string;
  userText?: string;
  chatId?: string;
  messageId?: string;
  dryRun?: boolean;
}): Promise<RunTaskResult> {
  const steps: string[] = [];
  const taskId = input.taskId.trim();
  if (!taskId) {
    return {
      ok: false,
      taskId: "",
      mode: "stub",
      steps,
      error: "task_id required",
    };
  }

  const creds = readFeishuEnv();
  const missing: string[] = [];
  if (!creds.appId) missing.push(FEISHU_ENV.appId);
  if (!creds.appSecret) missing.push(FEISHU_ENV.appSecret);
  if (missing.length) {
    steps.push(`credentials_missing:${missing.join(",")}`);
  } else {
    steps.push("credentials_present");
  }

  const loaded = await loadControlTask(taskId);
  let mode: "live" | "stub" = "live";
  let chatId = input.chatId;
  let messageId = input.messageId;
  let userText = input.userText;

  if (loaded.ok) {
    steps.push("control_task_loaded");
    chatId = chatId ?? loaded.task.chatId;
    messageId = messageId ?? loaded.task.messageId;
    userText = userText ?? loaded.task.userText;
    if (loaded.task.stub) mode = "stub";
  } else {
    mode = "stub";
    steps.push(`control_task_stub:${loaded.error}`);
    if (loaded.stubTask) {
      chatId = chatId ?? loaded.stubTask.chatId;
      messageId = messageId ?? loaded.stubTask.messageId;
      userText = userText ?? loaded.stubTask.userText;
    }
  }

  // Do NOT send Feishu chat "ack: received task…" placeholders.
  // Chat replies belong to the Automation agent after business work
  // (result summary, conflict list, or error) — see docs/automation-prompt.md.
  // TODO(P1+): when run_task itself finishes domain work, it may call a
  // business reply helper; still never send bare ack.
  const summary =
    missing.length > 0
      ? `error: missing secrets (names): ${missing.join(", ")}`
      : userText && userText.trim()
        ? `running: task ${taskId}; defer chat reply to automation business result`
        : `running: task ${taskId}; defer chat reply to automation business result`;

  if (!input.dryRun) {
    const updated = await updateControlTask(taskId, {
      status: missing.length ? "error" : "running",
      resultSummary: summary,
    });
    steps.push(
      updated.ok ? "status_update_stub_ok" : `status_update_failed:${updated.error}`,
    );
    // Intentionally no Feishu chat send here (no ack).
    steps.push(
      missing.length
        ? "chat_reply_deferred_error_to_automation"
        : "chat_reply_deferred_to_automation",
    );
    if (chatId || messageId) {
      steps.push("chat_ids_present_but_ack_suppressed");
    }
  } else {
    steps.push("dry_run");
  }

  const ok = missing.length === 0 || mode === "stub";
  return {
    ok: missing.length === 0 ? true : false,
    taskId,
    mode,
    steps,
    error: missing.length
      ? `Missing secrets (names only): ${missing.join(", ")}`
      : undefined,
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.taskId) {
    printHelp();
    process.exit(args.help ? 0 : 2);
  }

  const result = await runTask({
    taskId: args.taskId,
    userText: args.userText,
    chatId: args.chatId,
    messageId: args.messageId,
    dryRun: args.dryRun,
  });

  // Structured stdout for Automation logs — no secret values.
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok || result.mode === "stub" ? 0 : 1);
}

const isDirect =
  typeof process.argv[1] === "string" &&
  /run_task\.(ts|js|mjs|cjs)$/.test(process.argv[1].replace(/\\/g, "/"));

if (isDirect) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : "unknown_error";
    console.error(JSON.stringify({ ok: false, error: message }));
    process.exit(1);
  });
}
