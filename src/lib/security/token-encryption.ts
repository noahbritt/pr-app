import crypto from "crypto";
import { google } from "googleapis";
import { getRequiredEnv, getTokenEncryptionProvider, validateEnvironment } from "@/lib/env";

const LEGACY_ENV_PREFIX = "enc:";
const ENV_V1_PREFIX = "env:v1:";
const GCP_KMS_V1_PREFIX = "gcp-kms:v1:";
const GOOGLE_KMS_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

export type TokenCipherProvider = "plaintext" | "env" | "gcp-kms" | "unknown";

function isLegacyPlaintext(value: string): boolean {
  return !value.includes(":");
}

export function getTokenCipherProvider(value: string | null | undefined): TokenCipherProvider {
  if (!value) {
    return "unknown";
  }

  if (isLegacyPlaintext(value)) {
    return "plaintext";
  }

  if (value.startsWith(GCP_KMS_V1_PREFIX)) {
    return "gcp-kms";
  }

  if (value.startsWith(ENV_V1_PREFIX) || value.startsWith(LEGACY_ENV_PREFIX)) {
    return "env";
  }

  return "unknown";
}

function getEncryptionKey(): Buffer {
  const key = process.env.TOKEN_ENCRYPTION_KEY;
  if (!key) {
    throw new Error("TOKEN_ENCRYPTION_KEY environment variable is required");
  }
  return crypto.createHash("sha256").update(key).digest();
}

function parseGoogleKmsCredentials() {
  const base64Json = process.env.GOOGLE_KMS_CREDENTIALS_JSON_BASE64?.trim();
  if (base64Json) {
    try {
      return JSON.parse(Buffer.from(base64Json, "base64").toString("utf8"));
    } catch (error) {
      throw new Error(`Invalid GOOGLE_KMS_CREDENTIALS_JSON_BASE64: ${String(error)}`);
    }
  }

  const rawJson = process.env.GOOGLE_KMS_CREDENTIALS_JSON?.trim();
  if (!rawJson) {
    return undefined;
  }

  try {
    return JSON.parse(rawJson);
  } catch (error) {
    throw new Error(`Invalid GOOGLE_KMS_CREDENTIALS_JSON: ${String(error)}`);
  }
}

function getCloudKmsClient() {
  validateEnvironment("server");

  const credentials = parseGoogleKmsCredentials();
  const auth = new google.auth.GoogleAuth({
    scopes: [GOOGLE_KMS_SCOPE],
    credentials,
  });

  return google.cloudkms({
    version: "v1",
    auth,
  });
}

function encryptWithEnvironmentKey(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: env:v1:base64(iv + authTag + ciphertext)
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return `${ENV_V1_PREFIX}${combined.toString("base64")}`;
}

function decryptWithEnvironmentKey(value: string): string {
  if (isLegacyPlaintext(value)) {
    return value;
  }

  const key = getEncryptionKey();
  const encoded =
    value.startsWith(ENV_V1_PREFIX)
      ? value.slice(ENV_V1_PREFIX.length)
      : value.slice(LEGACY_ENV_PREFIX.length);
  const combined = Buffer.from(encoded, "base64");

  const iv = combined.subarray(0, 12);
  const authTag = combined.subarray(12, 28);
  const ciphertext = combined.subarray(28);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}

async function encryptWithGoogleKms(plaintext: string): Promise<string> {
  const kms = getCloudKmsClient();
  const name = getRequiredEnv("GOOGLE_KMS_KEY_NAME");

  const response = await kms.projects.locations.keyRings.cryptoKeys.encrypt({
    name,
    requestBody: {
      plaintext: Buffer.from(plaintext, "utf8").toString("base64"),
    },
  });

  if (!response.data.ciphertext) {
    throw new Error("Google Cloud KMS encrypt returned no ciphertext");
  }

  return `${GCP_KMS_V1_PREFIX}${response.data.ciphertext}`;
}

async function decryptWithGoogleKms(value: string): Promise<string> {
  const kms = getCloudKmsClient();
  const name = getRequiredEnv("GOOGLE_KMS_KEY_NAME");

  const response = await kms.projects.locations.keyRings.cryptoKeys.decrypt({
    name,
    requestBody: {
      ciphertext: value.slice(GCP_KMS_V1_PREFIX.length),
    },
  });

  if (!response.data.plaintext) {
    throw new Error("Google Cloud KMS decrypt returned no plaintext");
  }

  return Buffer.from(response.data.plaintext, "base64").toString("utf8");
}

export async function encryptToken(plaintext: string): Promise<string> {
  const provider = getTokenEncryptionProvider();
  if (provider === "gcp-kms") {
    return encryptWithGoogleKms(plaintext);
  }

  return encryptWithEnvironmentKey(plaintext);
}

export async function decryptToken(value: string): Promise<string> {
  if (isLegacyPlaintext(value)) {
    return value;
  }

  if (value.startsWith(GCP_KMS_V1_PREFIX)) {
    return decryptWithGoogleKms(value);
  }

  if (value.startsWith(ENV_V1_PREFIX) || value.startsWith(LEGACY_ENV_PREFIX)) {
    return decryptWithEnvironmentKey(value);
  }

  throw new Error("Unsupported token encryption format");
}

export function isTokenDecryptionError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  return (
    message.includes("unable to authenticate data") ||
    message.includes("unsupported state") ||
    message.includes("unsupported token encryption format")
  );
}

export function tokenNeedsReEncryption(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }

  const provider = getTokenEncryptionProvider();
  const currentCipherProvider = getTokenCipherProvider(value);

  if (provider === "gcp-kms") {
    return currentCipherProvider !== "gcp-kms";
  }

  return currentCipherProvider === "plaintext";
}
