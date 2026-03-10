export type TokenEncryptionProvider = "env" | "gcp-kms";

const PUBLIC_ENV_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;

const SERVER_ENV_VARS = [
  "NEXT_PUBLIC_APP_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "ANTHROPIC_API_KEY",
  "INNGEST_SIGNING_KEY",
] as const;

const validatedScopes = new Set<"public" | "server">();

type ValidationScope = "public" | "server";

export function getTokenEncryptionProvider(): TokenEncryptionProvider {
  const configured = process.env.TOKEN_ENCRYPTION_PROVIDER?.trim();

  if (configured === "gcp-kms" || configured === "env") {
    return configured;
  }

  if (process.env.GOOGLE_KMS_KEY_NAME?.trim()) {
    return "gcp-kms";
  }

  return "env";
}

export function validateEnvironment(scope: ValidationScope = "server"): void {
  if (validatedScopes.has(scope)) {
    return;
  }

  const requiredVars: string[] =
    scope === "server"
      ? [...PUBLIC_ENV_VARS, ...SERVER_ENV_VARS]
      : [...PUBLIC_ENV_VARS];

  if (scope === "server") {
    if (getTokenEncryptionProvider() === "gcp-kms") {
      requiredVars.push("GOOGLE_KMS_KEY_NAME");
    } else {
      requiredVars.push("TOKEN_ENCRYPTION_KEY");
    }
  }

  const missing = requiredVars.filter((key) => {
    const value = process.env[key];
    return value === undefined || value.trim() === "";
  });

  if (missing.length > 0) {
    const message = `Missing required environment variables: ${missing.join(", ")}`;
    if (process.env.NODE_ENV === "production") {
      throw new Error(message);
    }
    console.warn(message);
  }

  validatedScopes.add(scope);
}

export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}
