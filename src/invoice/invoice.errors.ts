export type InvoiceErrorCode = 'NOT_FOUND' | 'VALIDATION' | 'MERCHANT_NOT_FOUND';

export class InvoiceServiceError extends Error {
  constructor(
    message: string,
    public readonly code: InvoiceErrorCode
  ) {
    super(message);
    this.name = 'InvoiceServiceError';
  }
}
