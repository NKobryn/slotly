import 'server-only';
import { env } from './env';

/** An error response from the API, with its status and messages. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly messages: string[],
  ) {
    super(`API ${status}: ${messages.join('; ')}`);
    this.name = 'ApiError';
  }
}

interface ApiRequestInit extends Omit<RequestInit, 'body'> {
  /** Access token of the signed-in user, sent as a Bearer header. */
  token?: string;
  /** Serialized to JSON. */
  json?: unknown;
}

/**
 * Calls the Slotly API from the server (Server Components and Server Actions).
 * The browser never talks to the API directly and never sees the token.
 */
export async function api<T>(
  path: string,
  init: ApiRequestInit = {},
): Promise<T> {
  const { token, json, headers, ...rest } = init;

  const response = await fetch(`${env.API_URL}${path}`, {
    ...rest,
    headers: {
      accept: 'application/json',
      ...(json !== undefined && { 'content-type': 'application/json' }),
      ...(token && { authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: unknown;
    } | null;
    const raw = body?.message;
    const messages = Array.isArray(raw)
      ? raw.map(String)
      : [typeof raw === 'string' ? raw : response.statusText];
    throw new ApiError(response.status, messages);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
