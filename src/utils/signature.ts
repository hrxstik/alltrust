import crypto from 'crypto';

export function signPayload(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifySignature(
  rawBody: string,
  secret: string,
  providedSignature: string
): boolean {
  if (!providedSignature || typeof providedSignature !== 'string') {
    return false;
  }

  const expected = signPayload(rawBody, secret);

  try {
    const expectedBuf = Buffer.from(expected, 'hex');
    const providedBuf = Buffer.from(providedSignature, 'hex');

    if (expectedBuf.length !== providedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  } catch {
    return false;
  }
}
