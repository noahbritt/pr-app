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
    help: false,
    limit: undefined,
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--limit") {
      args.limit = Number(argv[i + 1]);
      i++;
    } else if (arg === "--json") {
      args.json = true;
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

async function decryptToken(value) {
  const provider = getTokenCipherProvider(value);

  if (provider === "none" || provider === "plaintext") {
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

function printHelp() {
  console.log(`
Inspect production token encryption health without mutating data.

Usage:
  node scripts/token-encryption-health.mjs
  node scripts/token-encryption-health.mjs --limit 25
  node scripts/token-encryption-health.mjs --json

Outputs:
  - target provider
  - target key version
  - users not on target provider
  - users below target key version
  - unreadable token rows
  - provider breakdown of stored token ciphertext
`.trim());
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

  if (args.limit && Number.isFinite(args.limit)) {
    query.limit(args.limit);
  }

  const { data: users, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch users: ${error.message}`);
  }

  const summary = {
    targetProvider,
    targetKeyVersion: CURRENT_KEY_VERSION,
    usersScanned: 0,
    usersWithTokens: 0,
    healthyUsers: 0,
    providerMismatches: 0,
    versionMismatches: 0,
    metadataGaps: 0,
    missingReencryptedAt: 0,
    unreadableRows: 0,
    cipherProviders: {
      none: 0,
      plaintext: 0,
      env: 0,
      "gcp-kms": 0,
      unknown: 0,
    },
    unreadableUsers: [],
  };

  for (const user of users || []) {
    summary.usersScanned++;

    const accessProvider = getTokenCipherProvider(user.google_access_token);
    const refreshProvider = getTokenCipherProvider(user.google_refresh_token);
    summary.cipherProviders[accessProvider]++;
    summary.cipherProviders[refreshProvider]++;

    if (!user.google_access_token && !user.google_refresh_token) {
      continue;
    }

    summary.usersWithTokens++;

    const providers = [accessProvider, refreshProvider].filter((provider) => provider !== "none");
    const providerMismatch = providers.some((provider) => provider !== targetProvider);
    const versionMismatch = (user.encryption_key_version || 0) < CURRENT_KEY_VERSION;
    const metadataGap = user.token_encryption_provider !== targetProvider;
    const missingReencryptedAt = !user.token_last_reencrypted_at;

    let unreadableError = null;
    try {
      if (user.google_access_token) {
        await decryptToken(user.google_access_token);
      }
      if (user.google_refresh_token) {
        await decryptToken(user.google_refresh_token);
      }
    } catch (error) {
      unreadableError = error instanceof Error ? error.message : String(error);
      summary.unreadableRows++;
      summary.unreadableUsers.push({
        id: user.id,
        email: user.email,
        accessProvider,
        refreshProvider,
        error: unreadableError,
      });
    }

    if (!unreadableError && !providerMismatch && !versionMismatch && !metadataGap) {
      summary.healthyUsers++;
    }

    if (providerMismatch) {
      summary.providerMismatches++;
    }
    if (versionMismatch) {
      summary.versionMismatches++;
    }
    if (metadataGap) {
      summary.metadataGaps++;
    }
    if (missingReencryptedAt) {
      summary.missingReencryptedAt++;
    }
  }

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log("");
  console.log(`Target provider: ${summary.targetProvider}`);
  console.log(`Target key version: ${summary.targetKeyVersion}`);
  console.log(`Users scanned: ${summary.usersScanned}`);
  console.log(`Users with tokens: ${summary.usersWithTokens}`);
  console.log(`Healthy users: ${summary.healthyUsers}`);
  console.log(`Provider mismatches: ${summary.providerMismatches}`);
  console.log(`Version mismatches: ${summary.versionMismatches}`);
  console.log(`Metadata gaps: ${summary.metadataGaps}`);
  console.log(`Missing re-encrypted timestamp: ${summary.missingReencryptedAt}`);
  console.log(`Unreadable token rows: ${summary.unreadableRows}`);
  console.log("");
  console.log("Ciphertext provider breakdown:");
  console.log(`- none: ${summary.cipherProviders.none}`);
  console.log(`- plaintext: ${summary.cipherProviders.plaintext}`);
  console.log(`- env: ${summary.cipherProviders.env}`);
  console.log(`- gcp-kms: ${summary.cipherProviders["gcp-kms"]}`);
  console.log(`- unknown: ${summary.cipherProviders.unknown}`);

  if (summary.unreadableUsers.length > 0) {
    console.log("");
    console.log("Unreadable users:");
    for (const user of summary.unreadableUsers) {
      console.log(
        `- ${user.id} (${user.email}) access=${user.accessProvider} refresh=${user.refreshProvider} error=${user.error}`
      );
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
