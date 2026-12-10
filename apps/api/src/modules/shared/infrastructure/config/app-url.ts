const DEFAULT_APP_URL = "http://localhost:5173";

/**
 * Origin of the APP (`APP_URL`, default http://localhost:5173), without a trailing slash.
 * Used for the CORS origin and for the links sent by email (e.g. `${resolveAppUrl()}/auth/...`).
 * Read on each call, so tests can change it with `vi.stubEnv`.
 */
export function resolveAppUrl(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.APP_URL?.trim();
  return (value ? value : DEFAULT_APP_URL).replace(/\/+$/, "");
}
