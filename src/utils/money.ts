import { FeeCalculation } from "../money/money.types";

const MINOR_UNIT_SCALE = 100;

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Amount must be a positive finite number");
  }
  const minor = Math.round(amount * MINOR_UNIT_SCALE);
  if (minor <= 0) {
    throw new Error("Amount is too small");
  }
  return minor;
}

export function fromMinorUnits(minor: number): number {
  return Number((minor / MINOR_UNIT_SCALE).toFixed(2));
}

export function calculateFee(
  amount: number,
  feePercent: number,
): FeeCalculation {
  if (!Number.isFinite(feePercent) || feePercent < 0 || feePercent >= 1) {
    throw new Error(
      "feePercent must be between 0 (inclusive) and 1 (exclusive)",
    );
  }

  const amountMinor = toMinorUnits(amount);
  const feeMinor = Math.round(amountMinor * feePercent);
  const amountToReceiveMinor = amountMinor - feeMinor;

  if (amountToReceiveMinor < 0) {
    throw new Error("Fee exceeds amount");
  }

  return {
    amountMinor,
    feeMinor,
    amountToReceiveMinor,
    amount: fromMinorUnits(amountMinor),
    fee: fromMinorUnits(feeMinor),
    amountToReceive: fromMinorUnits(amountToReceiveMinor),
  };
}
