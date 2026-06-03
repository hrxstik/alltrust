import { Router, Request, Response, NextFunction } from 'express';
import { webhookAuthMiddleware } from '../webhook/webhook.middleware';
import { processWebhookStatus } from '../invoice/invoice.service';
import { InvoiceServiceError } from '../invoice/invoice.errors';

const router = Router();

router.post('/', webhookAuthMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { invoiceId, status } = req.body ?? {};

    if (!invoiceId || (status !== 'paid' && status !== 'failed')) {
      res.status(400).json({
        error: 'Body must contain invoiceId and status (paid | failed)',
      });
      return;
    }

    const result = await processWebhookStatus(invoiceId, status);
    res.json({
      invoiceId: result.invoiceId,
      status: result.status,
      credited: result.credited,
      alreadyProcessed: result.alreadyProcessed,
    });
  } catch (error) {
    if (error instanceof InvoiceServiceError) {
      const statusCode = error.code === 'NOT_FOUND' ? 404 : 400;
      res.status(statusCode).json({ error: error.message });
      return;
    }
    next(error);
  }
});

export default router;
