import {
  missingCredentialMessage,
  readFeishuEnv,
  type FeishuCredentials,
} from "./feishu-env.js";

const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";

export type FeishuApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: number; status?: number };

type TokenCache = {
  token: string;
  /** Epoch ms when the cached token should be refreshed. */
  expMs: number;
};

let memoryToken: TokenCache | undefined;

export async function getTenantAccessToken(
  creds: FeishuCredentials = readFeishuEnv(),
): Promise<FeishuApiResult<string>> {
  if (!creds.appId || !creds.appSecret) {
    const missing = [
      !creds.appId ? "FEISHU_APP_ID" : null,
      !creds.appSecret ? "FEISHU_APP_SECRET" : null,
    ].filter((v): v is string => Boolean(v));
    return { ok: false, error: missingCredentialMessage(missing) };
  }

  const now = Date.now();
  if (memoryToken && memoryToken.expMs > now + 60_000) {
    return { ok: true, data: memoryToken.token };
  }

  const res = await fetch(`${FEISHU_API_BASE}/auth/v3/tenant_access_token/internal`, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      app_id: creds.appId,
      app_secret: creds.appSecret,
    }),
  });
  const json = (await res.json().catch(() => null)) as {
    code?: number;
    msg?: string;
    tenant_access_token?: string;
    expire?: number;
  } | null;

  if (!res.ok || !json || json.code !== 0 || !json.tenant_access_token) {
    return {
      ok: false,
      status: res.status,
      code: json?.code,
      error: json?.msg ?? `tenant_access_token_failed_${res.status}`,
    };
  }

  const expireSec = typeof json.expire === "number" ? json.expire : 7200;
  memoryToken = {
    token: json.tenant_access_token,
    expMs: now + expireSec * 1000,
  };
  return { ok: true, data: json.tenant_access_token };
}

export async function feishuFetch<T>(
  path: string,
  init: RequestInit & { query?: Record<string, string | undefined> } = {},
): Promise<FeishuApiResult<T>> {
  const tokenResult = await getTenantAccessToken();
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const url = new URL(
    path.startsWith("http") ? path : `${FEISHU_API_BASE}${path}`,
  );
  if (init.query) {
    for (const [key, value] of Object.entries(init.query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
  }

  const { query: _query, headers, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: {
      authorization: `Bearer ${tokenResult.data}`,
      "content-type": "application/json; charset=utf-8",
      ...headers,
    },
  });

  const json = (await res.json().catch(() => null)) as {
    code?: number;
    msg?: string;
    data?: T;
  } | null;

  if (!res.ok || !json || json.code !== 0) {
    return {
      ok: false,
      status: res.status,
      code: json?.code,
      error: json?.msg ?? `feishu_http_${res.status}`,
    };
  }

  return { ok: true, data: (json.data ?? ({} as T)) as T };
}

export type ReplyTextArgs = {
  chatId: string;
  text: string;
  replyToMessageId?: string;
};

/** Reply in a chat (or as a reply to a message when replyToMessageId is set). */
export async function replyTextMessage(
  args: ReplyTextArgs,
): Promise<FeishuApiResult<{ message_id?: string }>> {
  const content = JSON.stringify({ text: args.text });

  if (args.replyToMessageId) {
    return feishuFetch<{ message_id?: string }>(
      `/im/v1/messages/${encodeURIComponent(args.replyToMessageId)}/reply`,
      {
        method: "POST",
        body: JSON.stringify({
          content,
          msg_type: "text",
        }),
      },
    );
  }

  return feishuFetch<{ message_id?: string }>("/im/v1/messages", {
    method: "POST",
    query: { receive_id_type: "chat_id" },
    body: JSON.stringify({
      receive_id: args.chatId,
      msg_type: "text",
      content,
    }),
  });
}

export type ListBitableRecordsArgs = {
  appToken: string;
  tableId: string;
  pageSize?: number;
  pageToken?: string;
  viewId?: string;
};

export async function listBitableRecords(args: ListBitableRecordsArgs) {
  return feishuFetch<{
    items?: Array<{
      record_id?: string;
      fields?: Record<string, unknown>;
    }>;
    has_more?: boolean;
    page_token?: string;
    total?: number;
  }>(
    `/bitable/v1/apps/${encodeURIComponent(args.appToken)}/tables/${encodeURIComponent(args.tableId)}/records`,
    {
      method: "GET",
      query: {
        page_size: String(args.pageSize ?? 20),
        page_token: args.pageToken,
        view_id: args.viewId,
      },
    },
  );
}

export type CreateBitableRecordsArgs = {
  appToken: string;
  tableId: string;
  records: Array<{ fields: Record<string, unknown> }>;
};

export async function createBitableRecords(args: CreateBitableRecordsArgs) {
  return feishuFetch<{
    records?: Array<{
      record_id?: string;
      fields?: Record<string, unknown>;
    }>;
  }>(
    `/bitable/v1/apps/${encodeURIComponent(args.appToken)}/tables/${encodeURIComponent(args.tableId)}/records/batch_create`,
    {
      method: "POST",
      body: JSON.stringify({ records: args.records }),
    },
  );
}

export type DownloadMessageFileArgs = {
  messageId: string;
  fileKey: string;
  type?: "file" | "image";
};

/** Download a message attachment; returns base64 + content-type skeleton. */
export async function downloadMessageFile(args: DownloadMessageFileArgs) {
  const tokenResult = await getTenantAccessToken();
  if (!tokenResult.ok) {
    return tokenResult;
  }

  const type = args.type ?? "file";
  const url = new URL(
    `${FEISHU_API_BASE}/im/v1/messages/${encodeURIComponent(args.messageId)}/resources/${encodeURIComponent(args.fileKey)}`,
  );
  url.searchParams.set("type", type);

  const res = await fetch(url, {
    headers: { authorization: `Bearer ${tokenResult.data}` },
  });
  if (!res.ok) {
    return {
      ok: false as const,
      status: res.status,
      error: `download_failed_${res.status}`,
    };
  }

  const contentType = res.headers.get("content-type") ?? "application/octet-stream";
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    ok: true as const,
    data: {
      contentType,
      byteLength: buf.byteLength,
      base64: buf.toString("base64"),
    },
  };
}
