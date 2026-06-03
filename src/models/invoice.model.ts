import mongoose, { Schema, Document, Model } from 'mongoose';

export type InvoiceStatus = 'pending' | 'paid' | 'failed';

export interface IInvoice extends Document {
  amountMinor: number;
  feeMinor: number;
  amountToReceiveMinor: number;
  amount: number;
  fee: number;
  amountToReceive: number;
  currency: string;
  merchantId: string;
  status: InvoiceStatus;
  credited: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    amountMinor: { type: Number, required: true, min: 1 },
    feeMinor: { type: Number, required: true, min: 0 },
    amountToReceiveMinor: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true },
    fee: { type: Number, required: true },
    amountToReceive: { type: Number, required: true },
    currency: { type: String, required: true, uppercase: true, trim: true },
    merchantId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
      required: true,
    },
    credited: { type: Boolean, default: false, required: true },
  },
  { timestamps: true }
);

export const Invoice: Model<IInvoice> =
  mongoose.models.Invoice ?? mongoose.model<IInvoice>('Invoice', invoiceSchema);
