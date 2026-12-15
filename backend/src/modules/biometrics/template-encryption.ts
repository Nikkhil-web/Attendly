import { createCipheriv, randomBytes } from 'node:crypto';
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
