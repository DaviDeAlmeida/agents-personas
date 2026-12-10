import { clearSessionToken, getSessionToken } from "./session-token";

const API_PREFIX = "/api/v1";
const HTTP_NO_CONTENT = 204;
const HTTP_UNAUTHORIZED = 401;

/** Error of a non-2xx API response, with its status and parsed body (or null). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API request failed with status ${String(status)}`);
    this.name = "ApiError";
  }
}

export interface ApiRequestInit extends Omit<RequestInit, "body"> {
  /** Serialized as JSON. */
  body?: unknown;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

const unauthorizedListeners = new Set<() => void>();

/**
 * Calls `listener` whenever the API answers 401, after the session token is removed (e.g. the
 * session was revoked by a sign-in on another device). Returns the function that unsubscribes.
 */
export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

/**
 * Calls the API at `VITE_API_URL` + `/api/v1` + `path`, with JSON in and out.
 * Sends `Authorization: Bearer <token>` when there is a session token. When the API answers 401,
 * removes the token and tells the `onUnauthorized` listeners. Non-2xx responses reject with an
 * ApiError.
 */
export async function apiFetch<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const { body, headers: initHeaders, ...rest } = init;
  const headers = new Headers(initHeaders);
  headers.set("Accept", "application/json");
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const token = getSessionToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const baseUrl = String(import.meta.env.VITE_API_URL ?? "");
  const response = await fetch(`${baseUrl}${API_PREFIX}${path}`, {
    ...rest,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === HTTP_UNAUTHORIZED) {
    clearSessionToken();
    unauthorizedListeners.forEach((listener) => {
      listener();
    });
  }
  if (!response.ok) throw new ApiError(response.status, await readBody(response));
  if (response.status === HTTP_NO_CONTENT) return undefined as T;
  return (await readBody(response)) as T;
}
