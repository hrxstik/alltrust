import { Request } from "express";
import { InvoiceStatus } from "../models/invoice.model";

export interface WebhookRequest extends Request {
  rawBody?: string;
}

export interface WebhookProcessResult {
  invoiceId: string;
  status: InvoiceStatus;
  credited: boolean;
  alreadyProcessed: boolean;
}
