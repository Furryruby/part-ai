/** Env names for Feishu + Deployed Agent. Values stay in deploy secrets. */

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
  return `Missing Feishu credentials: ${missing.join(", ")}. Set them on the Deployed Agent; do not put secrets in chat.`;
}
