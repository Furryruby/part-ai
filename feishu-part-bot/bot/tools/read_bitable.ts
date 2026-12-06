import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { parseBitableUrl } from "../lib/bitable-url.js";
import { listBitableRecords } from "../lib/feishu-api.js";
import { asToolResult, type JsonFields } from "../lib/json-result.js";

export default defineTool({
  description: prompt`
    Read rows from a Feishu bitable (多维表格).
    Prefer a full bitable URL from the user; otherwise pass appToken + tableId.
    Use this before writing results or summarizing table contents.
  `,
  execution: "server",
  effect: "read",
  inputSchema: z.object({
    bitableUrl: z
      .string()
      .optional()
      .describe("Feishu/Lark bitable URL containing app token and table id"),
    appToken: z.string().optional().describe("Bitable app_token when URL is absent"),
    tableId: z.string().optional().describe("Table id when URL has no table param"),
    viewId: z.string().optional(),
    pageSize: z.number().int().min(1).max(100).optional(),
    pageToken: z.string().optional(),
  }),
  async execute(input) {
    const fromUrl = input.bitableUrl ? parseBitableUrl(input.bitableUrl) : null;
    if (input.bitableUrl && !fromUrl) {
      return asToolResult({
        ok: false,
        error: "invalid_bitable_url",
        hint: "Pass a feishu.cn/base/... or larksuite.com/base/... link.",
      });
    }

    const appToken = fromUrl?.appToken ?? input.appToken;
    const tableId = fromUrl?.tableId ?? input.tableId;
    const viewId = input.viewId ?? fromUrl?.viewId;

    if (!appToken || !tableId) {
      return asToolResult({
        ok: false,
        error: "missing_app_token_or_table_id",
        hint: "Provide bitableUrl with ?table=..., or both appToken and tableId.",
        parsed: fromUrl,
      });
    }

    const result = await listBitableRecords({
      appToken,
      tableId,
      viewId,
      pageSize: input.pageSize,
      pageToken: input.pageToken,
    });

    if (!result.ok) {
      return asToolResult({
        ok: false,
        error: result.error,
        code: result.code ?? null,
        status: result.status ?? null,
        appToken,
        tableId,
      });
    }

    const items = result.data.items ?? [];
    const records = items.map((item) => ({
      recordId: item.record_id ?? null,
      fields: asToolResult(item.fields ?? {}) as JsonFields,
    }));

    return asToolResult({
      ok: true,
      appToken,
      tableId,
      viewId: viewId ?? null,
      total: result.data.total ?? null,
      hasMore: Boolean(result.data.has_more),
      pageToken: result.data.page_token ?? null,
      recordCount: records.length,
      records,
    });
  },
});
