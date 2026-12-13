import mongoose from 'mongoose';
import {
  Payment,
  PaymentProvider,
  PaymentStatus,
} from '../src/models/Payment';

describe('Payment Model', () => {
  const validPaymentData = {
    booking: new mongoose.Types.ObjectId(),
    user: new mongoose.Types.ObjectId(),
    amount: 99.5,
    currency: '  usd ',
    transactionId: '  txn_test_12345  ',
  };

  it('validates and normalizes payment with default sandbox provider and pending status', () => {
    const payment = new Payment(validPaymentData);
    const error = payment.validateSync();

    expect(error).toBeUndefined();
    expect(payment.currency).toBe('USD');
    expect(payment.transactionId).toBe('txn_test_12345');
    expect(payment.provider).toBe(PaymentProvider.SANDBOX);
    expect(payment.status).toBe(PaymentStatus.PENDING);
  });

  it('configures unique indexes on transactionId and idempotencyKey', () => {
    expect(Payment.schema.path('transactionId').options.unique).toBe(true);
    expect(Payment.schema.path('idempotencyKey').options.unique).toBe(true);
    expect(Payment.schema.path('idempotencyKey').options.sparse).toBe(true);
  });

  it('strips __v when serialized to JSON', () => {
    const payment = new Payment(validPaymentData);
    const serialized = payment.toJSON() as unknown as Record<string, unknown>;

    expect(serialized.amount).toBe(99.5);
    expect(serialized.__v).toBeUndefined();
  });

  it('fails validation when required fields are missing or amount/status/provider are invalid', () => {
    const empty = new Payment({});
    const emptyError = empty.validateSync();

    expect(emptyError?.errors.booking).toBeDefined();
    expect(emptyError?.errors.user).toBeDefined();
    expect(emptyError?.errors.amount).toBeDefined();
    expect(emptyError?.errors.transactionId).toBeDefined();

    const negativeAmount = new Payment({ ...validPaymentData, amount: -5 });
    expect(negativeAmount.validateSync()?.errors.amount).toBeDefined();

    const invalidStatus = new Payment({
      ...validPaymentData,
      status: 'charged',
    });
    expect(invalidStatus.validateSync()?.errors.status).toBeDefined();

    const invalidProvider = new Payment({
      ...validPaymentData,
      provider: 'crypto',
    });
    expect(invalidProvider.validateSync()?.errors.provider).toBeDefined();
  });
});
