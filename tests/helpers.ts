import request from "supertest";
import { Express } from "express";
import { signPayload } from "../src/utils/signature";
import { config } from "../src/config";

export type WebhookBody = { invoiceId: string; status: "paid" | "failed" };

export function buildWebhookHeaders(
  body: object,
  options: {
    secret?: string;
    timestamp?: number;
    nonce?: string;
  } = {},
): Record<string, string> {
  const rawBody = JSON.stringify(body);
  const secret = options.secret ?? config.webhookSecret;
  const timestamp = String(options.timestamp ?? Date.now());
  const nonce =
    options.nonce ??
    `nonce-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return {
    "Content-Type": "application/json",
    "X-Signature": signPayload(rawBody, secret),
    "X-Timestamp": timestamp,
    "X-Nonce": nonce,
  };
}

export function logCase(title: string, input: unknown, output: unknown): void {
  if (process.env.TEST_LOG !== "1") {
    return;
  }
  console.log(`\n=== ${title} ===`);
  console.log("IN:", JSON.stringify(input, null, 2));
  console.log("OUT:", JSON.stringify(output, null, 2));
}

export function createTestInvoice(
  app: Express,
  payload: { amount: number; currency: string; merchantId: string } = {
    amount: 100,
    currency: "USD",
    merchantId: "merchant-demo",
  },
) {
  return request(app).post("/invoice").send(payload);
}

export async function sendWebhook(
  app: Express,
  body: WebhookBody,
  options: {
    secret?: string;
    timestamp?: number;
    nonce?: string;
    signedBody?: WebhookBody;
    expectStatus?: number;
  } = {},
) {
  const signedBody = options.signedBody ?? body;
  const headers = buildWebhookHeaders(signedBody, options);
  const res = await request(app).post("/webhook").set(headers).send(body);

  logCase(
    "POST /webhook",
    {
      headers: {
        "X-Nonce": headers["X-Nonce"],
        "X-Timestamp": headers["X-Timestamp"],
        "X-Signature": `${headers["X-Signature"].slice(0, 16)}…`,
      },
      body,
      signedAs: options.signedBody ? signedBody : undefined,
    },
    { status: res.status, body: res.body },
  );

  if (options.expectStatus !== undefined) {
    expect(res.status).toBe(options.expectStatus);
  }

  return res;
}
