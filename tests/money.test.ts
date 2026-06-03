import { calculateFee, fromMinorUnits, toMinorUnits } from '../src/utils/money';

describe('money calculations', () => {
  it('calculates fee and amountToReceive for 3% commission', () => {
    const result = calculateFee(100, 0.03);

    expect(result.amount).toBe(100);
    expect(result.fee).toBe(3);
    expect(result.amountToReceive).toBe(97);
    expect(result.amountMinor).toBe(10000);
    expect(result.feeMinor).toBe(300);
    expect(result.amountToReceiveMinor).toBe(9700);
  });

  it('avoids floating-point drift on typical decimal amounts', () => {
    const result = calculateFee(10.55, 0.025);

    expect(result.fee).toBe(0.26);
    expect(result.amountToReceive).toBe(10.29);
    expect(result.feeMinor + result.amountToReceiveMinor).toBe(result.amountMinor);
  });

  it('handles zero fee percent', () => {
    const result = calculateFee(50.5, 0);

    expect(result.fee).toBe(0);
    expect(result.amountToReceive).toBe(50.5);
  });

  it('rejects non-positive amounts', () => {
    expect(() => calculateFee(0, 0.03)).toThrow('positive');
    expect(() => calculateFee(-10, 0.03)).toThrow('positive');
  });

  it('converts minor units consistently', () => {
    expect(toMinorUnits(1.23)).toBe(123);
    expect(fromMinorUnits(123)).toBe(1.23);
  });
});
