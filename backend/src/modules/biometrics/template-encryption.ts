import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { ServiceUnavailableError } from '../../lib/errors.js';

export interface WrappedTemplate {
  encryptedPayload: Buffer;
  nonce: Buffer;
  authenticationTag: Buffer;
  wrappedDataKey: Buffer;
  keyReference: string;
  encryptionAlgorithm: string;
}

/** Development-only envelope encryption. Production must replace this with a KMS/HSM-backed provider. */
export function encryptTemplate(payload: Buffer): WrappedTemplate {
  if (env.NODE_ENV === 'production' || env.BIOMETRIC_ENROLLMENT_ENABLED !== 'true' || !env.BIOMETRIC_DEV_KEK_BASE64) {
    throw new ServiceUnavailableError('Biometric enrollment is not enabled', 'BIOMETRIC_ENROLLMENT_DISABLED');
  }

  const kek = Buffer.from(env.BIOMETRIC_DEV_KEK_BASE64, 'base64');
  const dataKey = randomBytes(32);
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', dataKey, nonce);
  cipher.setAAD(Buffer.from('attendly-face-template-v1'));
  const encryptedPayload = Buffer.concat([cipher.update(payload), cipher.final()]);
  const authenticationTag = cipher.getAuthTag();

  const wrapNonce = randomBytes(12);
  const wrapper = createCipheriv('aes-256-gcm', kek, wrapNonce);
  wrapper.setAAD(Buffer.from('attendly-template-data-key-v1'));
  const wrappedCiphertext = Buffer.concat([wrapper.update(dataKey), wrapper.final()]);
  const wrappedDataKey = Buffer.concat([wrapNonce, wrapper.getAuthTag(), wrappedCiphertext]);
  dataKey.fill(0);

  return {
    encryptedPayload,
    nonce,
    authenticationTag,
    wrappedDataKey,
    keyReference: 'development-env-kek-v1',
    encryptionAlgorithm: 'AES-256-GCM+AES-256-GCM-DEV-WRAP',
  };
}

/** Decrypt an active development template only for an authenticated 1:1 verification. */
export function decryptTemplate(template: {
  encryptedPayload: Uint8Array; nonce: Uint8Array; authenticationTag: Uint8Array;
  wrappedDataKey: Uint8Array; keyReference: string; encryptionAlgorithm: string;
}) {
  if (env.NODE_ENV === 'production' || env.BIOMETRIC_ENROLLMENT_ENABLED !== 'true' || !env.BIOMETRIC_DEV_KEK_BASE64 || template.keyReference !== 'development-env-kek-v1' || template.encryptionAlgorithm !== 'AES-256-GCM+AES-256-GCM-DEV-WRAP') {
    throw new ServiceUnavailableError('Local face verification is not enabled', 'BIOMETRIC_VERIFICATION_DISABLED');
  }
  const packed = Buffer.from(template.wrappedDataKey);
  if (packed.length !== 60) throw new ServiceUnavailableError('The enrolled face template is unavailable', 'TEMPLATE_UNAVAILABLE');
  const wrapper = createDecipheriv('aes-256-gcm', Buffer.from(env.BIOMETRIC_DEV_KEK_BASE64, 'base64'), packed.subarray(0, 12));
  wrapper.setAAD(Buffer.from('attendly-template-data-key-v1'));
  wrapper.setAuthTag(packed.subarray(12, 28));
  const dataKey = Buffer.concat([wrapper.update(packed.subarray(28)), wrapper.final()]);
  try {
    const decipher = createDecipheriv('aes-256-gcm', dataKey, Buffer.from(template.nonce));
    decipher.setAAD(Buffer.from('attendly-face-template-v1'));
    decipher.setAuthTag(Buffer.from(template.authenticationTag));
    return Buffer.concat([decipher.update(Buffer.from(template.encryptedPayload)), decipher.final()]);
  } finally { dataKey.fill(0); }
}
