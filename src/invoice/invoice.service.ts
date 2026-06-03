import mongoose from 'mongoose';
import { Invoice, IInvoice } from '../models/invoice.model';
import { Merchant } from '../models/merchant.model';
import { calculateFee } from '../utils/money';
import { findMerchant } from '../services/merchant.service';
import { InvoiceServiceError } from './invoice.errors';
import {
  CreateInvoiceInput,
  CreateInvoiceResult,
  InvoiceDetails,
} from './invoice.types';
import { WebhookProcessResult } from '../webhook/webhook.types';

export async function createInvoice(input: CreateInvoiceInput): Promise<CreateInvoiceResult> {
  const { amount, currency, merchantId } = input;

  if (!currency || typeof currency !== 'string' || currency.length < 3) {
    throw new InvoiceServiceError('Invalid currency', 'VALIDATION');
  }

  const merchant = await findMerchant(merchantId);
  if (!merchant) {
    throw new InvoiceServiceError('Merchant not found', 'MERCHANT_NOT_FOUND');
  }

  const {
    amountMinor,
    feeMinor,
    amountToReceiveMinor,
    amount: amountNormalized,
    fee,
    amountToReceive,
  } = calculateFee(amount, merchant.feePercent);

  const invoice = await Invoice.create({
    amountMinor,
    feeMinor,
    amountToReceiveMinor,
    amount: amountNormalized,
    fee,
    amountToReceive,
    currency: currency.toUpperCase(),
    merchantId,
    status: 'pending',
    credited: false,
  });

  return {
    invoiceId: invoice.id,
    amount: invoice.amount,
    fee: invoice.fee,
    amountToReceive: invoice.amountToReceive,
    currency: invoice.currency,
    status: invoice.status,
  };
}

export async function getInvoiceById(invoiceId: string): Promise<InvoiceDetails | null> {
  if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
    return null;
  }

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) {
    return null;
  }

  return mapInvoice(invoice);
}

function mapInvoice(invoice: IInvoice): InvoiceDetails {
  return {
    invoiceId: invoice.id,
    amount: invoice.amount,
    fee: invoice.fee,
    amountToReceive: invoice.amountToReceive,
    currency: invoice.currency,
    merchantId: invoice.merchantId,
    status: invoice.status,
    credited: invoice.credited,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
  };
}

export async function processWebhookStatus(
  invoiceId: string,
  status: 'paid' | 'failed'
): Promise<WebhookProcessResult> {
  if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
    throw new InvoiceServiceError('Invoice not found', 'NOT_FOUND');
  }

  const session = await mongoose.startSession();

  try {
    let result: WebhookProcessResult = {
      invoiceId,
      status: 'pending',
      credited: false,
      alreadyProcessed: false,
    };

    await session.withTransaction(async () => {
      const invoice = await Invoice.findById(invoiceId).session(session);
      if (!invoice) {
        throw new InvoiceServiceError('Invoice not found', 'NOT_FOUND');
      }

      if (invoice.status === status && (status !== 'paid' || invoice.credited)) {
        result = {
          invoiceId,
          status: invoice.status,
          credited: invoice.credited,
          alreadyProcessed: true,
        };
        return;
      }

      if (invoice.status === 'paid' && status === 'paid') {
        result = {
          invoiceId,
          status: 'paid',
          credited: invoice.credited,
          alreadyProcessed: true,
        };
        return;
      }

      if (status === 'failed') {
        if (invoice.status === 'paid') {
          result = {
            invoiceId,
            status: 'paid',
            credited: invoice.credited,
            alreadyProcessed: true,
          };
          return;
        }

        invoice.status = 'failed';
        await invoice.save({ session });
        result = {
          invoiceId,
          status: 'failed',
          credited: false,
          alreadyProcessed: false,
        };
        return;
      }

      if (status === 'paid') {
        if (invoice.status !== 'pending') {
          result = {
            invoiceId,
            status: invoice.status,
            credited: invoice.credited,
            alreadyProcessed: invoice.status === 'paid',
          };
          return;
        }

        const creditResult = await Merchant.findOneAndUpdate(
          { merchantId: invoice.merchantId },
          { $inc: { balanceMinor: invoice.amountToReceiveMinor } },
          { session, new: true }
        );

        if (!creditResult) {
          throw new InvoiceServiceError('Merchant not found', 'MERCHANT_NOT_FOUND');
        }

        const updated = await Invoice.findOneAndUpdate(
          { _id: invoiceId, status: 'pending', credited: false },
          { $set: { status: 'paid', credited: true } },
          { session, new: true }
        );

        if (!updated) {
          const current = await Invoice.findById(invoiceId).session(session);
          if (!current) {
            throw new InvoiceServiceError('Invoice not found', 'NOT_FOUND');
          }
          result = {
            invoiceId,
            status: current.status,
            credited: current.credited,
            alreadyProcessed: current.status === 'paid' && current.credited,
          };
          return;
        }

        result = {
          invoiceId,
          status: 'paid',
          credited: true,
          alreadyProcessed: false,
        };
      }
    });

    return result;
  } finally {
    await session.endSession();
  }
}
