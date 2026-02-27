#!/usr/bin/env node

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const ENC_PREFIX = "enc:";

function parseArgs(argv) {
  return {
    apply: argv.includes("--apply"),
    help: argv.includes("--help") || argv.includes("-h"),
  };
}

function loadDotEnvIfPresent() {
  const envPath = path.join(process.cwd(), ".env.local");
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

function getRequiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getEncryptionKey() {
  const secret = getRequiredEnv("TOKEN_ENCRYPTION_KEY");
  return crypto.createHash("sha256").update(secret).digest();
}

function isEncrypted(value) {
  return typeof value === "string" && value.startsWith(ENC_PREFIX);
}

function encryptToken(plaintext, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${Buffer.concat([iv, tag, ciphertext]).toString("base64")}`;
}

function printHelp() {
  console.log(`
Backfill plaintext Google OAuth tokens to encrypted format.

Usage:
  node scripts/backfill-token-encryption.mjs          # dry-run
  node scripts/backfill-token-encryption.mjs --apply  # write changes

Required env:
  NEXT_PUBLIC_SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY
  TOKEN_ENCRYPTION_KEY

Notes:
  - Script reads .env.local automatically if present.
  - Only tokens not prefixed with "enc:" are encrypted.
`.trim());
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  loadDotEnvIfPresent();

  const supabaseUrl = getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseServiceRoleKey = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const encryptionKey = getEncryptionKey();

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let hasTokensEncryptedColumn = true;
  let users;
  let { data, error } = await supabase
    .from("users")
    .select("id, google_access_token, google_refresh_token, tokens_encrypted");

  if (error && error.message.includes("tokens_encrypted")) {
    hasTokensEncryptedColumn = false;
    ({ data, error } = await supabase
      .from("users")
      .select("id, google_access_token, google_refresh_token"));
  }

  if (error) {
    throw new Error(`Failed to fetch users: ${error.message}`);
  }

  users = data;

  let scanned = 0;
  let alreadyEncrypted = 0;
  let needsBackfill = 0;
  let updated = 0;
  let failed = 0;

  for (const user of users || []) {
    scanned++;

    const access = user.google_access_token;
    const refresh = user.google_refresh_token;

    const hasAccess = typeof access === "string" && access.length > 0;
    const hasRefresh = typeof refresh === "string" && refresh.length > 0;
    if (!hasAccess && !hasRefresh) continue;

    const accessEncrypted = hasAccess ? isEncrypted(access) : true;
    const refreshEncrypted = hasRefresh ? isEncrypted(refresh) : true;

    if (
      accessEncrypted &&
      refreshEncrypted &&
      (!hasTokensEncryptedColumn || user.tokens_encrypted === true)
    ) {
      alreadyEncrypted++;
      continue;
    }

    needsBackfill++;

    const updateData = {};
    if (hasAccess && !accessEncrypted) {
      updateData.google_access_token = encryptToken(access, encryptionKey);
    }
    if (hasRefresh && !refreshEncrypted) {
      updateData.google_refresh_token = encryptToken(refresh, encryptionKey);
    }
    if (hasTokensEncryptedColumn) {
      if (accessEncrypted && refreshEncrypted) {
        updateData.tokens_encrypted = true;
      } else {
        const willHaveEncryptedAccess =
          (hasAccess && !accessEncrypted) || (hasAccess && accessEncrypted);
        const willHaveEncryptedRefresh =
          !hasRefresh || (hasRefresh && !refreshEncrypted) || (hasRefresh && refreshEncrypted);
        if (willHaveEncryptedAccess && willHaveEncryptedRefresh) {
          updateData.tokens_encrypted = true;
        }
      }
    }

    if (!args.apply) continue;

    const { error: updateError } = await supabase
      .from("users")
      .update(updateData)
      .eq("id", user.id);

    if (updateError) {
      failed++;
      console.error(`Failed to update user ${user.id}: ${updateError.message}`);
    } else {
      updated++;
    }
  }

  console.log("");
  console.log(`Mode: ${args.apply ? "APPLY" : "DRY-RUN"}`);
  console.log(`Users scanned: ${scanned}`);
  console.log(`Already encrypted: ${alreadyEncrypted}`);
  console.log(`Needs backfill: ${needsBackfill}`);
  console.log(`Updated: ${updated}`);
  console.log(`Failed: ${failed}`);
  console.log("");

  if (!args.apply) {
    console.log("No changes were written. Re-run with --apply to persist updates.");
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
