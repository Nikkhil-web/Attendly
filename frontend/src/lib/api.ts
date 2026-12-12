const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly code: string) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiEnvelope<T> = { success: true; data: T; meta: { requestId: string } };
type ErrorEnvelope = { success: false; error: { message: string; code: string }; meta: { requestId: string } };

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const requestId = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const headers = new Headers(init?.headers);
  headers.set('content-type', 'application/json');
  headers.set('x-request-id', requestId);
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });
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
