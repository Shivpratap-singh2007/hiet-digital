import { createHmac, timingSafeEqual } from 'node:crypto';

export interface WebhookVerifyInput {
  rawBody: string;
  signatureHeader: string;
  timestampHeader: string;
  secret: string;
  toleranceSeconds?: number;
  nowUnixSeconds?: number;
}

export interface WebhookVerifyResult {
  valid: boolean;
  reason?: 'missing_headers' | 'stale_timestamp' | 'signature_mismatch';
}

/**
 * Verifies payment gateway webhooks (Razorpay/Stripe-style HMAC-SHA256)
 * using constant-time comparison and timestamp replay protection.
 */
export function verifyWebhookSignature(input: WebhookVerifyInput): WebhookVerifyResult {
  const {
    rawBody,
    signatureHeader,
    timestampHeader,
    secret,
    toleranceSeconds = 300,
    nowUnixSeconds = Math.floor(Date.now() / 1000),
  } = input;

  if (!signatureHeader || !timestampHeader || !secret) {
    return { valid: false, reason: 'missing_headers' };
  }

  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(nowUnixSeconds - ts) > toleranceSeconds) {
    return { valid: false, reason: 'stale_timestamp' };
  }

  const expectedHex = createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`, 'utf8')
    .digest('hex');

  const providedHex = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase();
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(providedHex, 'utf8');

  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { valid: false, reason: 'signature_mismatch' };
  }

  return { valid: true };
}
