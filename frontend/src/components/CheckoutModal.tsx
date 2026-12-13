import { FormEvent, useState } from 'react';
import { BookingItem, EventItem } from '../types/api';
import { formatCurrency } from '../utils/formatters';
import { Alert } from './Alert';

export type CheckoutMethod = 'upi' | 'card';
export type UpiApp = 'GPay' | 'PhonePe' | 'Paytm' | 'BHIM';

export interface CheckoutSubmission {
  method: CheckoutMethod;
  payerName: string;
  referenceLabel: string;
  outcome: 'succeeded' | 'failed';
}

interface CheckoutModalProps {
  booking: BookingItem;
  eventInfo: EventItem | null;
  submitting: boolean;
  onClose: () => void;
  onSubmitPayment: (submission: CheckoutSubmission) => Promise<void>;
}

const UPI_APPS: readonly UpiApp[] = ['GPay', 'PhonePe', 'Paytm', 'BHIM'];

const formatCardDigits = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
};

const formatExpiryValue = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

export const CheckoutModal = ({
  booking,
  eventInfo,
  submitting,
  onClose,
  onSubmitPayment,
}: CheckoutModalProps) => {
  const [method, setMethod] = useState<CheckoutMethod>('upi');
  const [upiApp, setUpiApp] = useState<UpiApp>('GPay');
  const [payerName, setPayerName] = useState('');
  const [upiId, setUpiId] = useState('');

  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateAndBuild = (
    outcome: 'succeeded' | 'failed'
  ): CheckoutSubmission | null => {
    setValidationError(null);
    const trimmedName = payerName.trim();

    if (trimmedName.length < 2) {
      setValidationError('Please enter your full name.');
      return null;
    }

    if (method === 'upi') {
      const cleanUpi = upiId.trim();
      if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(cleanUpi)) {
        setValidationError(
          'Please enter a valid UPI ID (for example: name@okaxis).'
        );
        return null;
      }
      return {
        method,
        payerName: trimmedName,
        referenceLabel: `${upiApp} (${cleanUpi})`,
        outcome,
      };
    }

    const digitsOnly = cardNumber.replace(/\s+/g, '');
    if (digitsOnly.length !== 16) {
      setValidationError('Please enter a valid 16-digit card number.');
      return null;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry.trim())) {
      setValidationError('Please enter a valid card expiry in MM/YY format.');
      return null;
    }
    if (!/^\d{3,4}$/.test(cvv.trim())) {
      setValidationError('Please enter a valid 3 or 4 digit CVV.');
      return null;
    }

    return {
      method,
      payerName: trimmedName,
      referenceLabel: `Card •••• ${digitsOnly.slice(-4)}`,
      outcome,
    };
  };

  const handleConfirmSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submission = validateAndBuild('succeeded');
    if (!submission) return;
    await onSubmitPayment(submission);
  };

  const handleSimulateFailure = async () => {
    const submission = validateAndBuild('failed');
    if (!submission) return;
    await onSubmitPayment(submission);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-slate-950 via-purple-950 to-orange-950 p-5 text-white flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-orange-300">
              Secure Checkout
            </p>
            <h2 id="checkout-modal-title" className="mt-1 text-xl font-black">
              {eventInfo ? eventInfo.name : 'Complete Ticket Payment'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {booking.tickets} ticket(s) &bull; Amount Payable:{' '}
              <strong className="text-white">
                {formatCurrency(booking.totalPrice)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="rounded-lg bg-white/10 px-2.5 py-1 text-sm font-bold text-white hover:bg-white/20"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleConfirmSubmit} className="p-6 space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMethod('upi');
                setValidationError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                method === 'upi'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GPay / UPI
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod('card');
                setValidationError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                method === 'card'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Credit / Debit Card
            </button>
          </div>

          {validationError && (
            <Alert variant="error" message={validationError} />
          )}

          <div>
            <label
              htmlFor="checkout-payer-name"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              {method === 'upi' ? 'Full Name' : 'Cardholder Name'}
            </label>
            <input
              id="checkout-payer-name"
              type="text"
              value={payerName}
              onChange={(e) => setPayerName(e.target.value)}
              placeholder="Palak Nirav Sheth"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none"
            />
          </div>

          {method === 'upi' ? (
            <div className="space-y-3">
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                  Select UPI App
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {UPI_APPS.map((app) => (
                    <button
                      key={app}
                      type="button"
                      onClick={() => setUpiApp(app)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        upiApp === app
                          ? 'border-purple-600 bg-purple-50 text-purple-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {app}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkout-upi-id"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  UPI ID
                </label>
                <input
                  id="checkout-upi-id"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="palak@okaxis"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="checkout-card-number"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Card Number
                </label>
                <input
                  id="checkout-card-number"
                  type="text"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) =>
                    setCardNumber(formatCardDigits(e.target.value))
                  }
                  placeholder="4242 4242 4242 4242"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="checkout-card-expiry"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Expiry (MM/YY)
                  </label>
                  <input
                    id="checkout-card-expiry"
                    type="text"
                    inputMode="numeric"
                    value={expiry}
                    onChange={(e) =>
                      setExpiry(formatExpiryValue(e.target.value))
                    }
                    placeholder="12/28"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-purple-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="checkout-card-cvv"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    CVV
                  </label>
                  <input
                    id="checkout-card-cvv"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={cvv}
                    onChange={(e) =>
                      setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="123"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-purple-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSimulateFailure}
              className="rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Simulate Decline
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-95 disabled:opacity-60"
            >
              {submitting
                ? 'Processing Payment...'
                : `Pay ${formatCurrency(booking.totalPrice)} & Confirm Ticket`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
