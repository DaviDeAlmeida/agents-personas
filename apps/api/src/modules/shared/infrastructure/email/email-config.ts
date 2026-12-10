export type EmailConfig =
  | { provider: "resend"; from: string; apiKey: string }
  | { provider: "mailtrap"; from: string; token: string; sandboxId: number };

export type EmailEnv = Record<string, string | undefined>;

/**
 * Reads the email settings of the active provider: Resend when NODE_ENV is `production`,
 * the Mailtrap sandbox otherwise. Throws an error naming the variable that is missing,
 * so the API refuses to start with an incomplete configuration.
 */
export function loadEmailConfig(env: EmailEnv): EmailConfig {
  const from = required(env, "EMAIL_FROM");

  if (env.NODE_ENV === "production") {
    return { provider: "resend", from, apiKey: required(env, "RESEND_API_KEY") };
  }

  const token = required(env, "MAILTRAP_API_TOKEN");
  const rawSandboxId = required(env, "MAILTRAP_SANDBOX_ID");
  const sandboxId = Number(rawSandboxId);
  if (!/^\d+$/.test(rawSandboxId) || sandboxId <= 0) {
    throw new Error("MAILTRAP_SANDBOX_ID must be a positive integer");
  }

  return { provider: "mailtrap", from, token, sandboxId };
}

function required(env: EmailEnv, name: string): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
