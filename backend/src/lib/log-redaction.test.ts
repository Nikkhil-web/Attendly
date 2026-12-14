import { describe, expect, it } from 'vitest';
import { redactHeaders } from './log-redaction.js';

describe('sensitive header redaction', () => {
  it('redacts bearer tokens and cookie values without changing ordinary headers', () => {
    expect(redactHeaders({
      Authorization: 'Bearer secret-access-token',
      cookie: 'attendly_refresh=secret-refresh-token',
      'Set-Cookie': ['attendly_refresh=secret-refresh-token; HttpOnly'],
      'content-type': 'application/json',
    })).toEqual({
      Authorization: '[REDACTED]',
      cookie: '[REDACTED]',
      'Set-Cookie': '[REDACTED]',
      'content-type': 'application/json',
    });
  });
});
