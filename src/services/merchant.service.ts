import { Merchant, IMerchant } from "../models/merchant.model";

export async function findMerchant(
  merchantId: string,
): Promise<IMerchant | null> {
  return Merchant.findOne({ merchantId });
}

export async function findOrCreateMerchant(
  merchantId: string,
  feePercent: number,
): Promise<IMerchant> {
  const existing = await findMerchant(merchantId);
  if (existing) {
    return existing;
  }
  return Merchant.create({ merchantId, feePercent, balanceMinor: 0 });
}
