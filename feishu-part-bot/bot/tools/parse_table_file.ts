import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { downloadMessageFile } from "../lib/feishu-api.js";
import { asToolResult } from "../lib/json-result.js";

/**
 * File fallback for when the colleague cannot share a bitable link.
 * Downloads the Feishu message attachment, then returns a clear parse stub
 * until CSV/XLSX parsing is filled in with sample fixtures.
 */
export default defineTool({
  description: prompt`
    Download a Feishu message file (xlsx/csv fallback) and prepare tabular rows.
    Prefer read_bitable when a bitable URL is available.
    After parsing, write structured results with write_bitable — do not treat the file as the final delivery.
  `,
  execution: "server",
  effect: "read",
  inputSchema: z.object({
    messageId: z.string().describe("Feishu message_id that owns the file"),
    fileKey: z.string().describe("file_key or image_key from the message"),
    fileName: z.string().optional(),
    resourceType: z.enum(["file", "image"]).optional(),
  }),
  async execute(input) {
    const downloaded = await downloadMessageFile({
      messageId: input.messageId,
      fileKey: input.fileKey,
      type: input.resourceType ?? "file",
    });

    if (!downloaded.ok) {
      return asToolResult({
        ok: false,
        error: downloaded.error,
        status: "status" in downloaded ? (downloaded.status ?? null) : null,
        messageId: input.messageId,
        fileKey: input.fileKey,
      });
    }

    const name = (input.fileName ?? "").toLowerCase();
    const looksTabular =
      name.endsWith(".csv") ||
      name.endsWith(".xlsx") ||
      name.endsWith(".xls") ||
      downloaded.data.contentType.includes("csv") ||
      downloaded.data.contentType.includes("spreadsheet") ||
      downloaded.data.contentType.includes("excel");

    return asToolResult({
      ok: true,
      downloaded: true,
      messageId: input.messageId,
      fileKey: input.fileKey,
      fileName: input.fileName ?? null,
      contentType: downloaded.data.contentType,
      byteLength: downloaded.data.byteLength,
      looksTabular,
      // Parsing skeleton: keep bytes out of the model context; next iteration
      // materializes rows into host.files and returns a workspace path.
      parseStatus: "stub",
      rows: [],
      nextStep: looksTabular
        ? "CSV/XLSX row parsing is stubbed. Ask for a bitable URL if possible, or wait for the parse implementation with a sample file."
        : "Attachment does not look like csv/xlsx. Ask the colleague for a bitable link or a spreadsheet file.",
    });
  },
});
