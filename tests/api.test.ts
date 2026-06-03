import request from 'supertest';
import { createApp } from '../src/app';
import { buildWebhookHeaders, createTestInvoice, sendWebhook } from './helpers';
import { Merchant } from '../src/models/merchant.model';
import { config } from '../src/config';

const app = createApp();

describe('POST /invoice', () => {
  it('creates invoice with fee calculation', async () => {
    const res = await createTestInvoice(app, {
      amount: 1000,
      currency: 'USD',
      merchantId: 'merchant-demo',
    }).expect(201);

    expect(res.body).toMatchObject({
      amount: 1000,
      fee: 30,
      amountToReceive: 970,
      currency: 'USD',
      status: 'pending',
    });
    expect(res.body.invoiceId).toBeDefined();
  });

  it('returns 404 for unknown merchant', async () => {
    await createTestInvoice(app, {
      amount: 100,
      currency: 'USD',
      merchantId: 'unknown',
    }).expect(404);
  });

  it('returns 400 for invalid amount', async () => {
    await createTestInvoice(app, {
      amount: -1,
      currency: 'USD',
      merchantId: 'merchant-demo',
    }).expect(400);
  });
});

describe('GET /invoice/:id', () => {
  it('returns invoice status', async () => {
    const created = await createTestInvoice(app, {
      amount: 50,
      currency: 'EUR',
      merchantId: 'merchant-demo',
    }).expect(201);

    const res = await request(app).get(`/invoice/${created.body.invoiceId}`).expect(200);

    expect(res.body.status).toBe('pending');
    expect(res.body.amount).toBe(50);
  });

  it('returns 404 for unknown invoice id', async () => {
    await request(app).get('/invoice/507f1f77bcf86cd799439011').expect(404);
  });
});

describe('POST /webhook — security', () => {
  it('rejects missing webhook headers', async () => {
    const created = await createTestInvoice(app).expect(201);
    const body = { invoiceId: created.body.invoiceId, status: 'paid' as const };

    await request(app).post('/webhook').send(body).expect(401);
  });

  it('rejects invalid signature', async () => {
    const created = await createTestInvoice(app).expect(201);
    const body = { invoiceId: created.body.invoiceId, status: 'paid' as const };

    await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', 'deadbeef')
      .set('X-Timestamp', String(Date.now()))
      .set('X-Nonce', 'nonce-invalid-sig')
      .send(body)
      .expect(401);
  });

  it('rejects signature with wrong secret', async () => {
    const created = await createTestInvoice(app).expect(201);
    const body = { invoiceId: created.body.invoiceId, status: 'paid' as const };

    await sendWebhook(app, body, {
      secret: 'wrong-secret',
      nonce: 'wrong-secret-nonce',
      expectStatus: 401,
    });
  });

  it('rejects tampered body (signature for paid, body says failed)', async () => {
    const created = await createTestInvoice(app).expect(201);
    const signed = { invoiceId: created.body.invoiceId, status: 'paid' as const };
    const tampered = { invoiceId: created.body.invoiceId, status: 'failed' as const };

    await sendWebhook(app, tampered, {
      signedBody: signed,
      nonce: 'tampered-body-nonce',
      expectStatus: 401,
    });
  });

  it('rejects duplicate nonce (replay)', async () => {
    const created = await createTestInvoice(app).expect(201);
    const body = { invoiceId: created.body.invoiceId, status: 'paid' as const };
    const headers = buildWebhookHeaders(body, { nonce: 'fixed-nonce-duplicate' });

    await request(app).post('/webhook').set(headers).send(body).expect(200);
    await request(app).post('/webhook').set(headers).send(body).expect(409);
  });

  it('rejects expired timestamp', async () => {
    const created = await createTestInvoice(app).expect(201);
    const body = { invoiceId: created.body.invoiceId, status: 'paid' as const };
    const oldTimestamp = Date.now() - config.webhookMaxAgeMs - 1000;

    await sendWebhook(app, body, {
      timestamp: oldTimestamp,
      nonce: 'old-ts-nonce',
      expectStatus: 401,
    });
  });
});

describe('POST /webhook — business logic', () => {
  it('returns 404 for unknown invoiceId', async () => {
    await sendWebhook(
      app,
      { invoiceId: '507f1f77bcf86cd799439011', status: 'paid' },
      { nonce: 'unknown-invoice-nonce', expectStatus: 404 }
    );
  });

  it('marks invoice failed without crediting merchant', async () => {
    const created = await createTestInvoice(app, { amount: 80, currency: 'USD', merchantId: 'merchant-demo' })
      .expect(201);

    const body = { invoiceId: created.body.invoiceId, status: 'failed' as const };
    const res = await sendWebhook(app, body, { nonce: 'failed-nonce-1', expectStatus: 200 });

    expect(res.body).toMatchObject({ status: 'failed', credited: false });

    const merchant = await Merchant.findOne({ merchantId: 'merchant-demo' });
    expect(merchant?.balanceMinor).toBe(0);

    const invoice = await request(app).get(`/invoice/${created.body.invoiceId}`).expect(200);
    expect(invoice.body.status).toBe('failed');
    expect(invoice.body.credited).toBe(false);
  });

  it('does not downgrade paid invoice to failed', async () => {
    const created = await createTestInvoice(app).expect(201);
    const invoiceId = created.body.invoiceId;
    const paidBody = { invoiceId, status: 'paid' as const };

    await sendWebhook(app, paidBody, { nonce: 'paid-before-fail', expectStatus: 200 });

    await sendWebhook(app, { invoiceId, status: 'failed' }, { nonce: 'fail-after-paid', expectStatus: 200 });

    const invoice = await request(app).get(`/invoice/${invoiceId}`).expect(200);
    expect(invoice.body.status).toBe('paid');
    expect(invoice.body.credited).toBe(true);
  });

  it('credits merchant exactly once on repeated paid webhooks', async () => {
    const created = await createTestInvoice(app, { amount: 200, currency: 'USD', merchantId: 'merchant-demo' })
      .expect(201);

    const invoiceId = created.body.invoiceId;
    const body = { invoiceId, status: 'paid' as const };

    const first = await sendWebhook(app, body, { nonce: 'paid-webhook-1', expectStatus: 200 });
    expect(first.body).toMatchObject({
      status: 'paid',
      credited: true,
      alreadyProcessed: false,
    });

    const second = await sendWebhook(app, body, { nonce: 'paid-webhook-2', expectStatus: 200 });
    expect(second.body).toMatchObject({
      status: 'paid',
      credited: true,
      alreadyProcessed: true,
    });

    const merchant = await Merchant.findOne({ merchantId: 'merchant-demo' });
    expect(merchant?.balanceMinor).toBe(created.body.amountToReceive * 100);
  });
});

describe('POST /webhook — concurrent delivery', () => {
  it('applies credit only once when two paid webhooks run in parallel', async () => {
    const created = await createTestInvoice(app, { amount: 500, currency: 'USD', merchantId: 'merchant-demo' })
      .expect(201);

    const invoiceId = created.body.invoiceId;
    const body = { invoiceId, status: 'paid' as const };

    const [resA, resB] = await Promise.all([
      sendWebhook(app, body, { nonce: 'concurrent-a' }),
      sendWebhook(app, body, { nonce: 'concurrent-b' }),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    const creditedCount = [resA.body, resB.body].filter((b) => b.credited && !b.alreadyProcessed)
      .length;
    const alreadyProcessedCount = [resA.body, resB.body].filter((b) => b.alreadyProcessed).length;

    expect(creditedCount).toBe(1);
    expect(alreadyProcessedCount).toBe(1);

    const merchant = await Merchant.findOne({ merchantId: 'merchant-demo' });
    expect(merchant?.balanceMinor).toBe(created.body.amountToReceive * 100);
  });
});
