import { Router, Request, Response, NextFunction } from 'express';
import { createInvoice, getInvoiceById } from '../invoice/invoice.service';
import { InvoiceServiceError } from '../invoice/invoice.errors';

const router = Router();

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { amount, currency, merchantId } = req.body ?? {};

    if (typeof amount !== 'number' || !currency || !merchantId) {
      res.status(400).json({
        error: 'Required fields: amount (number), currency (string), merchantId (string)',
      });
      return;
    }

    const result = await createInvoice({ amount, currency, merchantId });
    res.status(201).json(result);
  } catch (error) {
    if (error instanceof InvoiceServiceError) {
      const status = error.code === 'MERCHANT_NOT_FOUND' ? 404 : 400;
      res.status(status).json({ error: error.message });
      return;
    }
    if (error instanceof Error && error.message.includes('Amount')) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invoice = await getInvoiceById(req.params.id);
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }
    res.json(invoice);
  } catch (error) {
    next(error);
  }
});

export default router;
