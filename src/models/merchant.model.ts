import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMerchant extends Document {
  merchantId: string;
  feePercent: number;
  balanceMinor: number;
}

const merchantSchema = new Schema<IMerchant>(
  {
    merchantId: { type: String, required: true, unique: true, index: true },
    feePercent: { type: Number, required: true, min: 0, max: 0.9999 },
    balanceMinor: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const Merchant: Model<IMerchant> =
  mongoose.models.Merchant ?? mongoose.model<IMerchant>('Merchant', merchantSchema);
