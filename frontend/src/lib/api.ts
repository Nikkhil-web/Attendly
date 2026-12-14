const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
let accessToken: string | null = null;
let refreshInFlight: Promise<{ accessToken: string }> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type ApiEnvelope<T> = { success: true; data: T; meta: { requestId: string } };
type ErrorEnvelope = { success: false; error: { message: string; code: string }; meta: { requestId: string } };

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await send(path, init, accessToken);
  if (response.status === 401 && accessToken && !isAuthEntryPoint(path)) {
    try {
      const refreshed = await refreshAccessToken();
      return await unwrap<T>(await send(path, init, refreshed.accessToken));
    } catch (error) {
      setAccessToken(null);
      sessionExpiredHandler?.();
      throw error;
    }
  }
  return unwrap<T>(response);
}

function isAuthEntryPoint(path: string) {
  return ['/auth/login', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password', '/auth/change-password', '/auth/logout', '/auth/logout-all']
    .some((entry) => path === entry);
}

async function send(path: string, init: RequestInit | undefined, token: string | null) {
  const requestId = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const headers = new Headers(init?.headers);
  headers.set('content-type', 'application/json');
  headers.set('x-request-id', requestId);
  if (token && !headers.has('authorization')) headers.set('authorization', `Bearer ${token}`);
  return fetch(`${apiBaseUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
}

async function unwrap<T>(response: Response): Promise<T> {
  let body: ApiEnvelope<T> | ErrorEnvelope;
  try {
    body = await response.json() as ApiEnvelope<T> | ErrorEnvelope;
  } catch {
    throw new ApiError('The service returned an unreadable response.', response.status, 'INVALID_RESPONSE');
  }
  if (!response.ok || !body.success) {
    const errorBody = body as ErrorEnvelope;
    throw new ApiError(errorBody.error?.message ?? 'The service could not complete this request.', response.status, errorBody.error?.code ?? 'REQUEST_FAILED');
  }
  return (body as ApiEnvelope<T>).data;
}

export function refreshAccessToken(): Promise<{ accessToken: string }> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const data = await unwrap<{ accessToken: string }>(await send('/auth/refresh', { method: 'POST' }, null));
      setAccessToken(data.accessToken);
      return data;
    })().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}
