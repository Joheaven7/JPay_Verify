import crypto from 'node:crypto';

const PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const configured = process.env.PAYMENT_CREDENTIALS_ENCRYPTION_KEY;
  if (process.env.NODE_ENV === 'production' && !configured) {
    throw new Error('PAYMENT_CREDENTIALS_ENCRYPTION_KEY must be configured in production');
  }

  // Development derives a dedicated key from the required session secret. Production
  // uses an independently managed 32-byte key so credentials can be rotated separately.
  const source = configured || process.env.SESSION_SECRET;
  if (!source) throw new Error('Payment credential encryption key is not configured');

  let material: Buffer;
  if (!configured) {
    material = Buffer.from(crypto.hkdfSync(
      'sha256',
      Buffer.from(source),
      Buffer.from('jpay-verify-development-key-v1'),
      Buffer.from('payment-credential-encryption'),
      32
    ));
  } else {
    material = /^[a-f0-9]{64}$/i.test(source)
      ? Buffer.from(source, 'hex')
      : Buffer.from(source, 'base64');
    if (material.length !== 32) {
      throw new Error('PAYMENT_CREDENTIALS_ENCRYPTION_KEY must be a 32-byte base64 or hex value');
    }
  }
  return material;
}

export function encryptCredential(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith(PREFIX)) return value;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`;
}

export function decryptCredential(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith(PREFIX)) {
    throw new Error('Legacy unencrypted payment credential encountered; run the credential encryption migration first');
  }
  const [ivPart, tagPart, ciphertextPart] = value.slice(PREFIX.length).split(':');
  if (!ivPart || !tagPart || !ciphertextPart) throw new Error('Malformed encrypted payment credential');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
