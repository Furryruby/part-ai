import { createDecipheriv, createHash, timingSafeEqual } from "node:crypto";

export type FeishuUrlVerification = {
  kind: "url_verification";
  challenge: string;
  token: string | undefined;
};

export type FeishuEventEnvelope = {
  kind: "event";
  /** Raw JSON object after optional decrypt. */
  payload: Record<string, unknown>;
  eventId: string | undefined;
  eventType: string | undefined;
  token: string | undefined;
};

export type FeishuParseResult =
  | FeishuUrlVerification
  | FeishuEventEnvelope
  | { kind: "invalid"; reason: string };

function equalUtf8(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) {
    return false;
  }
  return timingSafeEqual(ba, bb);
}

function equalHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length === 0 || ba.length !== bb.length) {
      return false;
    }
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

/**
 * Parse a Feishu event-subscription body (plain or `{ encrypt }` wrapped).
 * Signature / token checks are separate.
 */
export function parseFeishuBody(
  rawBody: string,
  encryptKey: string | undefined,
): FeishuParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody) as unknown;
  } catch {
    return { kind: "invalid", reason: "body_not_json" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "invalid", reason: "body_not_object" };
  }
  const obj = parsed as Record<string, unknown>;

  if (typeof obj.encrypt === "string") {
    if (!encryptKey) {
      return { kind: "invalid", reason: "encrypted_body_without_encrypt_key" };
    }
    let decrypted: string;
    try {
      decrypted = decryptFeishuEncrypt(obj.encrypt, encryptKey);
    } catch {
      return { kind: "invalid", reason: "decrypt_failed" };
    }
    return parseFeishuBody(decrypted, undefined);
  }

  if (obj.type === "url_verification" && typeof obj.challenge === "string") {
    return {
      kind: "url_verification",
      challenge: obj.challenge,
      token: typeof obj.token === "string" ? obj.token : undefined,
    };
  }

  const header =
    obj.header && typeof obj.header === "object" && !Array.isArray(obj.header)
      ? (obj.header as Record<string, unknown>)
      : undefined;

  const eventId =
    (typeof header?.event_id === "string" && header.event_id) ||
    (typeof obj.uuid === "string" && obj.uuid) ||
    undefined;
  const eventType =
    (typeof header?.event_type === "string" && header.event_type) ||
    (typeof obj.type === "string" && obj.type) ||
    undefined;
  const token =
    (typeof header?.token === "string" && header.token) ||
    (typeof obj.token === "string" && obj.token) ||
    undefined;

  return {
    kind: "event",
    payload: obj,
    eventId,
    eventType,
    token,
  };
}

/** Feishu: SHA256(timestamp + nonce + encrypt_key + body) hex vs X-Lark-Signature. */
export function verifyFeishuSignature(args: {
  timestamp: string | null;
  nonce: string | null;
  encryptKey: string;
  rawBody: string;
  signature: string | null;
}): boolean {
  if (!args.timestamp || !args.nonce || !args.signature) {
    return false;
  }
  const content = `${args.timestamp}${args.nonce}${args.encryptKey}${args.rawBody}`;
  const digest = createHash("sha256").update(content, "utf8").digest("hex");
  return equalHex(digest, args.signature);
}

export function verifyVerificationToken(
  presented: string | undefined,
  expected: string | undefined,
): boolean {
  if (!expected) {
    // Token not configured: skip (local/dev). Production should set it.
    return true;
  }
  if (!presented) {
    return false;
  }
  return equalUtf8(presented, expected);
}

/** AES-256-CBC decrypt of Feishu `encrypt` field (SHA256(key) as key material). */
export function decryptFeishuEncrypt(encrypt: string, encryptKey: string): string {
  const key = createHash("sha256").update(encryptKey, "utf8").digest();
  const buf = Buffer.from(encrypt, "base64");
  if (buf.length < 17) {
    throw new Error("encrypt_payload_too_short");
  }
  const iv = buf.subarray(0, 16);
  const decipher = createDecipheriv("aes-256-cbc", key, iv);
  const decrypted = Buffer.concat([
    decipher.update(buf.subarray(16)),
    decipher.final(),
  ]);
  // Feishu prefixes 16 random bytes before the JSON plaintext.
  return decrypted.subarray(16).toString("utf8");
}
