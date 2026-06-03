import { InvoiceStatus } from "../models/invoice.model";

export interface CreateInvoiceInput {
  amount: number;
  currency: string;
  merchantId: string;
}

export interface CreateInvoiceResult {
  invoiceId: string;
  amount: number;
  fee: number;
  amountToReceive: number;
  currency: string;
  status: InvoiceStatus;
}

export interface InvoiceDetails {
  invoiceId: string;
  amount: number;
  fee: number;
  amountToReceive: number;
  currency: string;
  merchantId: string;
  status: InvoiceStatus;
  credited: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
