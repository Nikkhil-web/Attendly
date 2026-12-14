const sensitiveHeaders = new Set(['authorization', 'proxy-authorization', 'cookie', 'set-cookie']);

export function redactHeaders(headers: Record<string, unknown> | undefined) {
  if (!headers) return headers;
  const safeHeaders = { ...headers };
  for (const name of Object.keys(safeHeaders)) {
    if (sensitiveHeaders.has(name.toLowerCase())) safeHeaders[name] = '[REDACTED]';
  }
  return safeHeaders;
}
