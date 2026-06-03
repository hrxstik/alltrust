import { Response, NextFunction } from 'express';
import { config } from '../config';
import { verifySignature } from '../utils/signature';
import { registerNonce } from '../services/redis.service';
import { WebhookRequest } from './webhook.types';
import { WebhookAuthError } from './webhook.errors';

export async function webhookAuthMiddleware(
  req: WebhookRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const signature = req.header('X-Signature');
    const timestampHeader = req.header('X-Timestamp');
    const nonce = req.header('X-Nonce');

    if (!signature || !timestampHeader || !nonce) {
      throw new WebhookAuthError('Missing required webhook headers');
    }

    const rawBody = req.rawBody;
    if (rawBody === undefined) {
      throw new WebhookAuthError('Raw body not available for signature verification', 500);
    }

    if (!verifySignature(rawBody, config.webhookSecret, signature)) {
      throw new WebhookAuthError('Invalid signature');
    }

    const timestamp = Number(timestampHeader);
    if (!Number.isFinite(timestamp)) {
      throw new WebhookAuthError('Invalid timestamp');
    }

    const age = Math.abs(Date.now() - timestamp);
    if (age > config.webhookMaxAgeMs) {
      throw new WebhookAuthError('Timestamp outside allowed window');
    }

    const nonceRegistered = await registerNonce(nonce, config.nonceTtlSeconds);
    if (!nonceRegistered) {
      throw new WebhookAuthError('Duplicate nonce', 409);
    }

    next();
  } catch (error) {
    if (error instanceof WebhookAuthError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    next(error);
  }
}
