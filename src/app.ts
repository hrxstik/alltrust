import express, { Express, Request, Response, NextFunction } from 'express';
import invoiceRoutes from './routes/invoice.routes';
import webhookRoutes from './routes/webhook.routes';
import { WebhookRequest } from './webhook/webhook.types';

export function createApp(): Express {
  const app = express();

  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as WebhookRequest).rawBody = buf.toString('utf8');
      },
    })
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/invoice', invoiceRoutes);
  app.use('/webhook', webhookRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
