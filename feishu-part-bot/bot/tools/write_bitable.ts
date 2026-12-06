import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { parseBitableUrl } from "../lib/bitable-url.js";
import { createBitableRecords } from "../lib/feishu-api.js";
import { asToolResult, type JsonFields } from "../lib/json-result.js";

const jsonPrimitive = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export default defineTool({
  description: prompt`
    Append structured result rows to a Feishu bitable (多维表格).
    This is the primary delivery surface — prefer writing here over long chat dumps.
    Field keys must match existing column names in the target table.
  `,
  execution: "server",
  effect: "write",
  inputSchema: z.object({
    bitableUrl: z.string().optional(),
    appToken: z.string().optional(),
    tableId: z.string().optional(),
    records: z
      .array(
        z.object({
          fields: z.record(z.string(), jsonPrimitive),
        }),
      )
      .min(1)
      .max(100),
  }),
  dryRunResult: ({ records, bitableUrl, appToken, tableId }) =>
    asToolResult({
      ok: true,
      dryRun: true,
      wouldCreate: records.length,
      bitableUrl: bitableUrl ?? null,
      appToken: appToken ?? null,
      tableId: tableId ?? null,
    }),
  async execute(input) {
    const fromUrl = input.bitableUrl ? parseBitableUrl(input.bitableUrl) : null;
    if (input.bitableUrl && !fromUrl) {
      return asToolResult({
        ok: false,
        error: "invalid_bitable_url",
      });
    }

    const appToken = fromUrl?.appToken ?? input.appToken;
    const tableId = fromUrl?.tableId ?? input.tableId;
    if (!appToken || !tableId) {
      return asToolResult({
        ok: false,
        error: "missing_app_token_or_table_id",
        hint: "Provide bitableUrl with ?table=..., or both appToken and tableId.",
      });
    }

    const result = await createBitableRecords({
      appToken,
      tableId,
      records: input.records,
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

    const created = (result.data.records ?? []).map((row) => ({
      recordId: row.record_id ?? null,
      fields: asToolResult(row.fields ?? {}) as JsonFields,
    }));

    return asToolResult({
      ok: true,
      appToken,
      tableId,
      created,
    });
  },
});
