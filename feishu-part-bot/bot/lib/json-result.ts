import type { ToolResultValue } from "@grok/agent-sdk";

/** Coerce API payloads into ToolResultValue (no `unknown` / interface types). */
export function asToolResult(value: unknown): ToolResultValue {
  return JSON.parse(JSON.stringify(value)) as ToolResultValue;
}

export type JsonFields = { [key: string]: ToolResultValue };
