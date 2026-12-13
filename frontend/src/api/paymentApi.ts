import { apiRequest } from './client';
import { PaymentItem, PaymentProvider } from '../types/api';

export interface CreatePaymentPayload {
  bookingId: string;
  provider?: PaymentProvider;
  currency?: string;
  idempotencyKey?: string;
}

export const getMyPaymentsRequest = async (): Promise<PaymentItem[]> => {
  const data = await apiRequest<{ payments: PaymentItem[] }>('/payments/me');
  return data.payments;
};

export const createPaymentRequest = async (
  payload: CreatePaymentPayload
): Promise<PaymentItem> => {
  const data = await apiRequest<{ payment: PaymentItem }>('/payments/create', {
    method: 'POST',
    body: payload,
  });
  return data.payment;
};

export const confirmPaymentRequest = async (
  paymentId: string,
  outcome: 'succeeded' | 'failed',
  failureReason?: string
): Promise<PaymentItem> => {
  const data = await apiRequest<{ payment: PaymentItem }>(
    `/payments/${paymentId}/confirm`,
    {
      method: 'POST',
      body: failureReason ? { outcome, failureReason } : { outcome },
    }
  );
  return data.payment;
};

export const refundPaymentRequest = async (
  paymentId: string
): Promise<PaymentItem> => {
  const data = await apiRequest<{ payment: PaymentItem }>(
    `/payments/${paymentId}/refund`,
    {
      method: 'POST',
    }
  );
  return data.payment;
};
