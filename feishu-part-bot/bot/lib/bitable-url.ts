export type BitableRef = {
  appToken: string;
  tableId: string | undefined;
  viewId: string | undefined;
};

/**
 * Extract app_token / table_id / view_id from common Feishu/Lark bitable URLs.
 * Examples:
 * - https://xxx.feishu.cn/base/<appToken>?table=<tableId>&view=<viewId>
 * - https://xxx.larksuite.com/base/<appToken>?table=...
 */
export function parseBitableUrl(url: string): BitableRef | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host.endsWith("feishu.cn") &&
    !host.endsWith("feishu.com") &&
    !host.endsWith("larksuite.com") &&
    !host.endsWith("larkoffice.com")
  ) {
    return null;
  }

  const pathMatch = parsed.pathname.match(/\/(?:base|wiki)\/([A-Za-z0-9]+)/);
  const appToken = pathMatch?.[1];
  if (!appToken) {
    return null;
  }

  return {
    appToken,
    tableId: parsed.searchParams.get("table") ?? undefined,
    viewId: parsed.searchParams.get("view") ?? undefined,
  };
}

/** Find the first bitable URL in free text. */
export function findBitableUrl(text: string): string | undefined {
  const match = text.match(
    /https?:\/\/[^\s<>"']+(?:feishu\.(?:cn|com)|larksuite\.com|larkoffice\.com)\/(?:base|wiki)\/[A-Za-z0-9]+[^\s<>"']*/i,
  );
  return match?.[0];
}
