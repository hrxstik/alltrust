import { signPayload, verifySignature } from '../src/utils/signature';

describe('webhook signature', () => {
  const secret = 'test-secret';
  const body = JSON.stringify({ invoiceId: 'abc', status: 'paid' });

  it('signs and verifies valid payload', () => {
    const signature = signPayload(body, secret);
    expect(verifySignature(body, secret, signature)).toBe(true);
  });

  it('rejects tampered body', () => {
    const signature = signPayload(body, secret);
    const tampered = JSON.stringify({ invoiceId: 'abc', status: 'failed' });
    expect(verifySignature(tampered, secret, signature)).toBe(false);
  });

  it('rejects wrong secret', () => {
    const signature = signPayload(body, secret);
    expect(verifySignature(body, 'other-secret', signature)).toBe(false);
  });

  it('rejects invalid signature format', () => {
    expect(verifySignature(body, secret, 'not-hex')).toBe(false);
    expect(verifySignature(body, secret, '')).toBe(false);
  });
});
