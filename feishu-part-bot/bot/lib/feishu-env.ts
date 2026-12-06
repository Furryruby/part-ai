/** Env names for Feishu. Values stay in Automation / deploy Secrets UI only. */

export const FEISHU_ENV = {
  appId: "FEISHU_APP_ID",
  appSecret: "FEISHU_APP_SECRET",
  verificationToken: "FEISHU_VERIFICATION_TOKEN",
  encryptKey: "FEISHU_ENCRYPT_KEY",
  botOpenId: "FEISHU_BOT_OPEN_ID",
} as const;

export type FeishuCredentials = {
  appId: string;
  appSecret: string;
  verificationToken: string | undefined;
  encryptKey: string | undefined;
  botOpenId: string | undefined;
};

export function readFeishuEnv(
  env: NodeJS.ProcessEnv = process.env,
): FeishuCredentials {
  return {
    appId: env[FEISHU_ENV.appId]?.trim() ?? "",
    appSecret: env[FEISHU_ENV.appSecret]?.trim() ?? "",
    verificationToken: emptyToUndefined(env[FEISHU_ENV.verificationToken]),
    encryptKey: emptyToUndefined(env[FEISHU_ENV.encryptKey]),
    botOpenId: emptyToUndefined(env[FEISHU_ENV.botOpenId]),
  };
}

function emptyToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function missingCredentialMessage(missing: string[]): string {
  return `Missing Feishu credentials: ${missing.join(", ")}. Set them in Cursor Automation Secrets (or Deployed Agent Secrets); do not put secrets in chat.`;
}
