import { API_BASE_URL } from './env';

/** Error thrown for any non-2xx response, carrying the API's error code and message. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

type Handlers = {
  getToken: () => string | null;
  onUnauthorized: () => void;
  onPasswordResetRequired: () => void;
};

let handlers: Handlers = {
  getToken: () => null,
  onUnauthorized: () => undefined,
  onPasswordResetRequired: () => undefined,
};

/** Wired once by AuthProvider. */
export function configureHttp(h: Handlers) {
  handlers = h;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  module?: 'tms' | 'hrms' | 'finance';
  signal?: AbortSignal;
}

/** The ONE HTTP client (FRONTEND_RULES §3). Services call this; pages never call fetch directly. */
export async function http<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_BASE_URL}${path}`, window.location.origin);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = handlers.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.module) headers['X-Cogent-Module'] = opts.module;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.');
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const code = json?.error?.code ?? 'HTTP_' + res.status;
    const message = json?.error?.message ?? res.statusText ?? 'Request failed';
    if (res.status === 401 && token) handlers.onUnauthorized();
    if (res.status === 403 && code === 'PASSWORD_RESET_REQUIRED') handlers.onPasswordResetRequired();
    throw new ApiError(res.status, code, message, json?.error?.details);
  }
  return json as T;
}

/** Unwraps { success, data }. */
export async function httpData<T>(path: string, opts?: RequestOptions): Promise<T> {
  const r = await http<{ success: true; data: T }>(path, opts);
  return r.data;
}
