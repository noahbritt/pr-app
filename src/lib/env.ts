const PUBLIC_ENV_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;

const SERVER_ENV_VARS = [
  "NEXT_PUBLIC_APP_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TOKEN_ENCRYPTION_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "ANTHROPIC_API_KEY",
  "INNGEST_SIGNING_KEY",
] as const;

const validatedScopes = new Set<"public" | "server">();

type ValidationScope = "public" | "server";

export function validateEnvironment(scope: ValidationScope = "server"): void {
  if (validatedScopes.has(scope)) {
    return;
  }

  const requiredVars =
    scope === "server" ? [...PUBLIC_ENV_VARS, ...SERVER_ENV_VARS] : PUBLIC_ENV_VARS;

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
  return value;
}
