#!/usr/bin/env node

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { google } from "googleapis";
import { createClient } from "@supabase/supabase-js";

const LEGACY_ENV_PREFIX = "enc:";
const ENV_V1_PREFIX = "env:v1:";
const GCP_KMS_V1_PREFIX = "gcp-kms:v1:";
const GOOGLE_KMS_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
const CURRENT_KEY_VERSION = 2;

function parseArgs(argv) {
  const args = {
    apply: false,
    help: false,
    limit: undefined,
    userId: undefined,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--apply") {
      args.apply = true;
    } else if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--limit") {
      args.limit = Number(argv[i + 1]);
      i++;
    } else if (arg === "--user-id") {
      args.userId = argv[i + 1];
      i++;
    }
  }

  return args;
}

function loadDotEnvIfPresent(filename) {
  const envPath = path.join(process.cwd(), filename);
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function loadEnvironment() {
  loadDotEnvIfPresent(".env.local");
  loadDotEnvIfPresent(".env");
}

function getRequiredEnv(name) {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

function getTargetProvider() {
  const configured = process.env.TOKEN_ENCRYPTION_PROVIDER?.trim();
  if (configured === "gcp-kms" || configured === "env") {
    return configured;
  }

  if (process.env.GOOGLE_KMS_KEY_NAME?.trim()) {
    return "gcp-kms";
  }

  return "env";
}

function getEncryptionKey() {
  const secret = getRequiredEnv("TOKEN_ENCRYPTION_KEY");
  return crypto.createHash("sha256").update(secret).digest();
}

function parseGoogleKmsCredentials() {
  const base64Json = process.env.GOOGLE_KMS_CREDENTIALS_JSON_BASE64?.trim();
  if (base64Json) {
    return JSON.parse(Buffer.from(base64Json, "base64").toString("utf8"));
  }

  const rawJson = process.env.GOOGLE_KMS_CREDENTIALS_JSON?.trim();
  if (!rawJson) {
    return undefined;
  }

  return JSON.parse(rawJson);
}

let kmsClient;
function getCloudKmsClient() {
  if (kmsClient) {
    return kmsClient;
  }

  const auth = new google.auth.GoogleAuth({
    scopes: [GOOGLE_KMS_SCOPE],
    credentials: parseGoogleKmsCredentials(),
  });

  kmsClient = google.cloudkms({
    version: "v1",
    auth,
  });

  return kmsClient;
}

function getKmsKeyName() {
  return getRequiredEnv("GOOGLE_KMS_KEY_NAME")
    .replace(/\\n/g, "")
    .replace(/\s+/g, "");
}

function getTokenCipherProvider(value) {
  if (!value) return "none";
  if (!value.includes(":")) return "plaintext";
  if (value.startsWith(GCP_KMS_V1_PREFIX)) return "gcp-kms";
  if (value.startsWith(ENV_V1_PREFIX) || value.startsWith(LEGACY_ENV_PREFIX)) return "env";
  return "unknown";
}

function decryptWithEnvironmentKey(value) {
  if (!value.includes(":")) {
    return value;
  }

  const key = getEncryptionKey();
  const encoded = value.startsWith(ENV_V1_PREFIX)
    ? value.slice(ENV_V1_PREFIX.length)
    : value.slice(LEGACY_ENV_PREFIX.length);
  const combined = Buffer.from(encoded, "base64");

  const iv = combined.subarray(0, 12);
  const authTag = combined.subarray(12, 28);
  const ciphertext = combined.subarray(28);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

function encryptWithEnvironmentKey(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENV_V1_PREFIX}${Buffer.concat([iv, authTag, ciphertext]).toString("base64")}`;
}

async function decryptWithGoogleKms(value) {
  const kms = getCloudKmsClient();
  const response = await kms.projects.locations.keyRings.cryptoKeys.decrypt({
    name: getKmsKeyName(),
    requestBody: {
      ciphertext: value.slice(GCP_KMS_V1_PREFIX.length),
    },
  });

  if (!response.data.plaintext) {
    throw new Error("Google Cloud KMS decrypt returned no plaintext");
  }

  return Buffer.from(response.data.plaintext, "base64").toString("utf8");
}

async function encryptWithGoogleKms(plaintext) {
  const kms = getCloudKmsClient();
  const response = await kms.projects.locations.keyRings.cryptoKeys.encrypt({
    name: getKmsKeyName(),
    requestBody: {
      plaintext: Buffer.from(plaintext, "utf8").toString("base64"),
    },
  });

  if (!response.data.ciphertext) {
    throw new Error("Google Cloud KMS encrypt returned no ciphertext");
  }

  return `${GCP_KMS_V1_PREFIX}${response.data.ciphertext}`;
}

async function decryptToken(value) {
  const provider = getTokenCipherProvider(value);

  if (provider === "plaintext") {
    return value;
  }
  if (provider === "env") {
    return decryptWithEnvironmentKey(value);
  }
  if (provider === "gcp-kms") {
    return decryptWithGoogleKms(value);
  }

  throw new Error("Unsupported token encryption format");
}

async function encryptTokenForTarget(plaintext, provider) {
  if (provider === "gcp-kms") {
    return encryptWithGoogleKms(plaintext);
  }
  return encryptWithEnvironmentKey(plaintext);
}

function printHelp() {
  console.log(`
Backfill Google OAuth tokens to the configured encryption provider.

Usage:
  node scripts/backfill-token-encryption.mjs
  node scripts/backfill-token-encryption.mjs --apply
  node scripts/backfill-token-encryption.mjs --apply --limit 25
  node scripts/backfill-token-encryption.mjs --apply --user-id <uuid>

Behavior:
  - Dry-run by default
  - Re-encrypts legacy plaintext/env tokens into the configured target provider
  - Normalizes metadata columns:
      encryption_key_version = ${CURRENT_KEY_VERSION}
      token_encryption_provider = env | gcp-kms
      token_last_reencrypted_at = now()

Required env:
  NEXT_PUBLIC_SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY

When migrating legacy env-encrypted tokens:
  TOKEN_ENCRYPTION_KEY must still be set to the original legacy key.

When target provider is gcp-kms:
  GOOGLE_KMS_KEY_NAME
  GOOGLE_KMS_CREDENTIALS_JSON_BASE64 (or application default credentials)
`.trim());
}

function summarizeProviders(user) {
  return {
    access: getTokenCipherProvider(user.google_access_token),
    refresh: getTokenCipherProvider(user.google_refresh_token),
  };
}

function hasToken(user) {
  return Boolean(user.google_access_token || user.google_refresh_token);
}

function metadataMatchesTarget(user, targetProvider) {
  return (
    user.encryption_key_version === CURRENT_KEY_VERSION &&
    user.token_encryption_provider === targetProvider
  );
}

function ciphertextAlreadyOnTarget(user, targetProvider) {
  const accessProvider = getTokenCipherProvider(user.google_access_token);
  const refreshProvider = getTokenCipherProvider(user.google_refresh_token);

  const accessOk =
    !user.google_access_token ||
    accessProvider === targetProvider;
  const refreshOk =
    !user.google_refresh_token ||
    refreshProvider === targetProvider;

  return accessOk && refreshOk;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  loadEnvironment();

  const supabase = createClient(
    getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
    getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const targetProvider = getTargetProvider();
  const query = supabase
    .from("users")
    .select(
      "id, email, google_access_token, google_refresh_token, encryption_key_version, token_encryption_provider, token_last_reencrypted_at"
    )
    .order("created_at", { ascending: true });

  if (args.userId) {
    query.eq("id", args.userId);
  }
  if (args.limit && Number.isFinite(args.limit)) {
    query.limit(args.limit);
  }

  const { data: users, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch users: ${error.message}`);
  }

  const stats = {
    scanned: 0,
    withTokens: 0,
    alreadyHealthy: 0,
    metadataOnly: 0,
    reencrypted: 0,
    unreadable: 0,
    updated: 0,
    failed: 0,
  };

  const unreadableUsers = [];

  for (const user of users || []) {
    stats.scanned++;
    if (!hasToken(user)) {
      continue;
    }

    stats.withTokens++;

    const alreadyOnTarget = ciphertextAlreadyOnTarget(user, targetProvider);
    const metadataOk = metadataMatchesTarget(user, targetProvider);

    if (alreadyOnTarget && metadataOk) {
      stats.alreadyHealthy++;
      continue;
    }

    const updateData = {
      encryption_key_version: CURRENT_KEY_VERSION,
      token_encryption_provider: targetProvider,
      token_last_reencrypted_at: new Date().toISOString(),
    };

    if (!alreadyOnTarget) {
      try {
        if (user.google_access_token) {
          const plaintext = await decryptToken(user.google_access_token);
          updateData.google_access_token = await encryptTokenForTarget(plaintext, targetProvider);
        }

        if (user.google_refresh_token) {
          const plaintext = await decryptToken(user.google_refresh_token);
          updateData.google_refresh_token = await encryptTokenForTarget(plaintext, targetProvider);
        }

        stats.reencrypted++;
      } catch (migrationError) {
        stats.unreadable++;
        unreadableUsers.push({
          id: user.id,
          email: user.email,
          providers: summarizeProviders(user),
          error: migrationError instanceof Error ? migrationError.message : String(migrationError),
        });
        continue;
      }
    } else {
      stats.metadataOnly++;
    }

    if (!args.apply) {
      continue;
    }

    const { error: updateError } = await supabase
      .from("users")
      .update(updateData)
      .eq("id", user.id);

    if (updateError) {
      stats.failed++;
      console.error(`Failed to update user ${user.id}: ${updateError.message}`);
    } else {
      stats.updated++;
    }
  }

  console.log("");
  console.log(`Mode: ${args.apply ? "APPLY" : "DRY-RUN"}`);
  console.log(`Target provider: ${targetProvider}`);
  console.log(`Users scanned: ${stats.scanned}`);
  console.log(`Users with tokens: ${stats.withTokens}`);
  console.log(`Already healthy: ${stats.alreadyHealthy}`);
  console.log(`Metadata-only fixes: ${stats.metadataOnly}`);
  console.log(`Ciphertext re-encryptions needed: ${stats.reencrypted}`);
  console.log(`Unreadable token rows: ${stats.unreadable}`);
  console.log(`Updated: ${stats.updated}`);
  console.log(`Failed writes: ${stats.failed}`);
  console.log("");

  if (unreadableUsers.length > 0) {
    console.log("Unreadable token rows:");
    for (const user of unreadableUsers) {
      console.log(
        `- ${user.id} (${user.email}) access=${user.providers.access} refresh=${user.providers.refresh} error=${user.error}`
      );
    }
    console.log("");
  }

  if (!args.apply) {
    console.log("No changes were written. Re-run with --apply to persist updates.");
  }

  if (stats.failed > 0 || stats.unreadable > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
