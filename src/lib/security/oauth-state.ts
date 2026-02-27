import crypto from "crypto";

function getSigningKey(): Buffer {
  const key = process.env.OAUTH_STATE_SECRET || process.env.INNGEST_SIGNING_KEY;
  if (!key) {
    throw new Error("OAUTH_STATE_SECRET or INNGEST_SIGNING_KEY must be set");
  }
  return crypto.createHash("sha256").update(key).digest();
}

interface OAuthStatePayload {
  clerkId: string;
  timestamp: number;
  from?: string;
}

export function createSignedState(payload: OAuthStatePayload): string {
  const key = getSigningKey();
  const payloadStr = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const hmac = crypto.createHmac("sha256", key).update(payloadStr).digest("base64url");
  return `${payloadStr}.${hmac}`;
}

export function verifyAndDecodeState(state: string): OAuthStatePayload {
  const dotIndex = state.indexOf(".");
  if (dotIndex === -1) {
    throw new Error("Invalid state format");
  }

  const payloadStr = state.slice(0, dotIndex);
  const signature = state.slice(dotIndex + 1);

  const key = getSigningKey();
  const expected = crypto.createHmac("sha256", key).update(payloadStr).digest("base64url");

  const sigBuf = Buffer.from(signature, "base64url");
  const expectedBuf = Buffer.from(expected, "base64url");

  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error("Invalid state signature");
  }

  const payload = JSON.parse(Buffer.from(payloadStr, "base64url").toString()) as OAuthStatePayload;
  return payload;
}
