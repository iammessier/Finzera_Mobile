import { API_BASE_URL } from '../config';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

/**
 * Set by AuthContext. Returns a fresh access token, or null when the session
 * can't be renewed (the user is then signed out).
 */
type RefreshHandler = () => Promise<string | null>;
let refreshHandler: RefreshHandler | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setRefreshHandler(handler: RefreshHandler | null) {
  refreshHandler = handler;
}

/** One refresh at a time: parallel 401s all wait for the same renewal. */
function renewAccessToken(): Promise<string | null> {
  if (!refreshHandler) return Promise.resolve(null);
  if (!refreshInFlight) {
    refreshInFlight = refreshHandler()
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function send(path: string, rest: RequestInit, headers: HeadersInit | undefined, auth: boolean) {
  // File uploads: let fetch set the multipart Content-Type with its boundary.
  const isForm = typeof FormData !== 'undefined' && rest.body instanceof FormData;
  return fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  });
}

export async function api<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  let res = await send(path, rest, headers, auth);

  // Access token expired or invalid: renew once and retry the same request.
  if (res.status === 401 && auth && accessToken) {
    const fresh = await renewAccessToken();
    if (fresh) {
      res = await send(path, rest, headers, auth);
    }
  }

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const err = data?.error || data;
    throw new ApiError(
      res.status,
      err?.code || 'ERROR',
      err?.message || `Request failed (${res.status})`,
      err?.details
    );
  }
  return data as T;
}

/** Turn an unknown error into a message for an alert. */
export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}
