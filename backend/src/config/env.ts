import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1).default('postgresql://attendly:attendly@127.0.0.1:5434/attendly?schema=public'),
  TEST_DATABASE_URL: z.string().min(1).default('postgresql://attendly_test:attendly_test@localhost:5433/attendly_test?schema=public'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ACCESS_TOKEN_SECRET: z.string().min(32).default('development-only-change-this-secret-32chars'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  AUTH_COOKIE_NAME: z.string().default('attendly_refresh'),
  AUTH_COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
  AUTH_COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
  PASSWORD_RESET_URL: z.string().url().default('http://localhost:5173/reset-password'),
  SMTP_HOST: z.string().default('127.0.0.1'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().email().default('no-reply@attendly.local'),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).optional(),
  BIOMETRIC_ENROLLMENT_ENABLED: z.enum(['true', 'false']).default('false'),
  BIOMETRIC_DEV_KEK_BASE64: z.string().optional(),
}).superRefine((value, context) => {
  if (value.NODE_ENV === 'production' && value.ACCESS_TOKEN_SECRET === 'development-only-change-this-secret-32chars') {
    context.addIssue({ code: 'custom', path: ['ACCESS_TOKEN_SECRET'], message: 'Must be configured in production' });
  }
  if (value.NODE_ENV === 'production' && value.AUTH_COOKIE_SECURE !== 'true') {
    context.addIssue({ code: 'custom', path: ['AUTH_COOKIE_SECURE'], message: 'Must be true in production' });
  }
  if (value.AUTH_COOKIE_SAME_SITE === 'none' && value.AUTH_COOKIE_SECURE !== 'true') {
    context.addIssue({ code: 'custom', path: ['AUTH_COOKIE_SAME_SITE'], message: 'SameSite=None requires AUTH_COOKIE_SECURE=true' });
  }
  if (value.NODE_ENV === 'production' && value.SMTP_HOST === '127.0.0.1') {
    context.addIssue({ code: 'custom', path: ['SMTP_HOST'], message: 'Must be configured in production' });
  }
  if (value.BIOMETRIC_ENROLLMENT_ENABLED === 'true' && !value.BIOMETRIC_DEV_KEK_BASE64) {
    context.addIssue({ code: 'custom', path: ['BIOMETRIC_DEV_KEK_BASE64'], message: 'A deployment-managed KMS/HSM provider must be configured before enabling biometric enrollment' });
  }
  if (value.NODE_ENV === 'production' && value.BIOMETRIC_ENROLLMENT_ENABLED === 'true') {
    context.addIssue({ code: 'custom', path: ['BIOMETRIC_ENROLLMENT_ENABLED'], message: 'Production enrollment remains disabled until a KMS/HSM key provider is implemented and approved' });
  }
  if (value.BIOMETRIC_DEV_KEK_BASE64) {
    const key = Buffer.from(value.BIOMETRIC_DEV_KEK_BASE64, 'base64');
    if (key.length !== 32 || key.toString('base64') !== value.BIOMETRIC_DEV_KEK_BASE64) {
      context.addIssue({ code: 'custom', path: ['BIOMETRIC_DEV_KEK_BASE64'], message: 'Must be a base64-encoded 32-byte development key' });
    }
  }
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  throw new Error(`Invalid environment configuration: ${z.prettifyError(result.error)}`);
}

export const env = result.data;
export const corsOrigins = env.FRONTEND_ORIGIN.split(',').map((origin) => origin.trim());

export function isTrustedOrigin(origin: string) {
  if (corsOrigins.includes(origin)) return true;
  if (env.NODE_ENV !== 'development') return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' || parsed.port !== '5173') return false;
    const octets = parsed.hostname.split('.').map(Number);
    if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
    return octets[0] === 10 ||
      (octets[0] === 172 && octets[1]! >= 16 && octets[1]! <= 31) ||
      (octets[0] === 192 && octets[1] === 168);
  } catch {
    return false;
  }
}
