import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cancelBookingRequest, getMyBookingsRequest } from '../api/bookingApi';
import {
  confirmPaymentRequest,
  createPaymentRequest,
  getMyPaymentsRequest,
  refundPaymentRequest,
} from '../api/paymentApi';
import { Alert } from '../components/Alert';
import { CheckoutModal, CheckoutSubmission } from '../components/CheckoutModal';
import { BookingItem, EventItem, PaymentItem } from '../types/api';
import {
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../utils/formatters';

const isPopulatedEvent = (event: BookingItem['event']): event is EventItem =>
  typeof event === 'object' && event !== null && 'name' in event;

const STATUS_BADGE: Record<string, string> = {
  confirmedPaid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  paymentPending: 'bg-amber-50 text-amber-800 border-amber-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  succeeded: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  refunded: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const BookingsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [paidMethods, setPaidMethods] = useState<Record<string, string>>({});
  const [checkoutBooking, setCheckoutBooking] = useState<BookingItem | null>(
    null
  );

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bookingList, paymentList] = await Promise.all([
        getMyBookingsRequest(),
        getMyPaymentsRequest(),
      ]);
      setBookings(bookingList);
      setPayments(paymentList);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const paymentByBookingId = useMemo(() => {
    const map = new Map<string, PaymentItem>();
    for (const payment of payments) {
      const existing = map.get(payment.booking);
      if (
        !existing ||
        existing.status === 'failed' ||
        payment.status === 'succeeded' ||
        payment.status === 'pending'
      ) {
        map.set(payment.booking, payment);
      }
    }
    return map;
  }, [payments]);

  useEffect(() => {
    const payId = searchParams.get('pay');
    if (!payId || bookings.length === 0) return;

    const target = bookings.find(
      (b) =>
        b.id === payId &&
        b.status === 'confirmed' &&
        paymentByBookingId.get(b.id)?.status !== 'succeeded'
    );
    if (target) {
      setCheckoutBooking(target);
      setSearchParams({}, { replace: true });
    }
  }, [bookings, paymentByBookingId, searchParams, setSearchParams]);

  const upsertPayment = (updated: PaymentItem) => {
    setPayments((prev) => {
      const exists = prev.some((item) => item.id === updated.id);
      if (exists) {
        return prev.map((item) => (item.id === updated.id ? updated : item));
      }
      return [updated, ...prev];
    });
  };

  const handleCancelBooking = async (bookingId: string) => {
    setError(null);
    setSuccess(null);
    setBusyId(bookingId);
    try {
      const result = await cancelBookingRequest(bookingId);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? result.booking : item))
      );
      setSuccess('Booking cancelled and tickets returned to event inventory.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to cancel booking.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleCheckoutSubmit = async (submission: CheckoutSubmission) => {
    if (!checkoutBooking) return;
    setError(null);
    setSuccess(null);
    setCheckoutSubmitting(true);

    try {
      const existing = paymentByBookingId.get(checkoutBooking.id);
      const pendingPayment =
        existing && existing.status === 'pending'
          ? existing
          : await createPaymentRequest({
              bookingId: checkoutBooking.id,
              provider: 'sandbox',
              currency: 'INR',
            });

      const confirmedPayment = await confirmPaymentRequest(
        pendingPayment.id,
        submission.outcome,
        submission.outcome === 'failed'
          ? `Declined during ${submission.referenceLabel} authorization`
          : undefined
      );

      upsertPayment(confirmedPayment);

      if (submission.outcome === 'succeeded') {
        setPaidMethods((prev) => ({
          ...prev,
          [checkoutBooking.id]: `${submission.payerName} • ${submission.referenceLabel}`,
        }));
        setSuccess(
          `Payment succeeded via ${submission.referenceLabel}! Your ticket is now confirmed.`
        );
      } else {
        setError(
          `Payment failed via ${submission.referenceLabel}. Please retry to confirm your ticket.`
        );
      }
      setCheckoutBooking(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to process payment.'));
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleRefundPayment = async (paymentId: string) => {
    setError(null);
    setSuccess(null);
    setBusyId(paymentId);
    try {
      const updated = await refundPaymentRequest(paymentId);
      upsertPayment(updated);
      setSuccess('Payment refunded successfully.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to refund payment.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <section className="bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900 text-white py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-fuchsia-200">
              Tickets &amp; Checkout
            </span>
            <h1 className="mt-2 text-3xl font-black">My Bookings</h1>
            <p className="mt-1 text-sm text-slate-300">
              Complete GPay / UPI or Card payment to unlock your confirmed e-ticket pass.
            </p>
          </div>
          <Link
            to="/events"
            className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-95 transition"
          >
            Browse Events
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-6">
        {error && <Alert variant="error" message={error} />}
        {success && <Alert variant="success" message={success} />}

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Loading bookings...
          </p>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm space-y-4">
            <p className="text-slate-700 font-semibold">
              You have not booked any tickets yet.
            </p>
            <Link
              to="/events"
              className="inline-block rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-95"
            >
              Find an Event
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const eventInfo = isPopulatedEvent(booking.event)
                ? booking.event
                : null;
              const payment = paymentByBookingId.get(booking.id);
              const isNotCancelled = booking.status !== 'cancelled';
              const isPaid = payment?.status === 'succeeded';

              return (
                <article
                  key={booking.id}
                  className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 border-l-4 ${
                    booking.status === 'cancelled'
                      ? 'border-l-slate-400'
                      : isPaid
                      ? 'border-l-emerald-500'
                      : 'border-l-amber-500'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-900">
                        {eventInfo ? eventInfo.name : `Event #${booking.event}`}
                      </h2>
                      {eventInfo && (
                        <p className="text-sm text-slate-600 mt-0.5">
                          {eventInfo.venue} &bull;{' '}
                          {formatDateTime(eventInfo.dateTime)}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        Reserved on {formatDateTime(booking.bookedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {booking.status === 'cancelled' ? (
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold capitalize ${STATUS_BADGE.cancelled}`}
                        >
                          cancelled
                        </span>
                      ) : isPaid ? (
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${STATUS_BADGE.confirmedPaid}`}
                        >
                          Ticket Confirmed &amp; Paid
                        </span>
                      ) : (
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${STATUS_BADGE.paymentPending}`}
                        >
                          Payment Pending
                        </span>
                      )}

                      {payment && (
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold capitalize ${
                            STATUS_BADGE[payment.status] ??
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          Payment: {payment.status}
                        </span>
                      )}
                    </div>
                  </div>

                  {isNotCancelled && isPaid && payment && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-bold text-emerald-900 uppercase tracking-wide">
                          Digital E-Ticket Pass Verified
                        </p>
                        <p className="text-emerald-800">
                          Pass ID:{' '}
                          <span className="font-mono font-bold">
                            ET-{booking.id.slice(-8).toUpperCase()}
                          </span>
                          {paidMethods[booking.id] && (
                            <> &bull; Paid by {paidMethods[booking.id]}</>
                          )}
                        </p>
                      </div>
                      <span className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white">
                        ADMIT {booking.tickets}
                      </span>
                    </div>
                  )}

                  {payment?.status === 'failed' && payment.failureReason && (
                    <p className="text-xs font-medium text-red-700">
                      Last attempt failed: {payment.failureReason}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex flex-wrap items-center gap-4 text-slate-700">
                      <span>
                        Tickets: <strong>{booking.tickets}</strong>
                      </span>
                      <span>
                        Total:{' '}
                        <strong>{formatCurrency(booking.totalPrice)}</strong>
                      </span>
                      {payment && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
                          TX: {payment.transactionId}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isNotCancelled &&
                        (!payment ||
                          payment.status === 'pending' ||
                          payment.status === 'failed') && (
                          <button
                            type="button"
                            onClick={() => setCheckoutBooking(booking)}
                            className="rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-4 py-2 text-xs font-bold text-white shadow hover:opacity-95"
                          >
                            {payment?.status === 'failed'
                              ? 'Retry Payment (GPay / Card)'
                              : 'Pay Now (GPay / UPI / Card)'}
                          </button>
                        )}

                      {payment && payment.status === 'succeeded' && (
                        <button
                          type="button"
                          disabled={busyId === payment.id}
                          onClick={() => handleRefundPayment(payment.id)}
                          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Request Refund
                        </button>
                      )}

                      {isNotCancelled && (
                        <button
                          type="button"
                          disabled={busyId === booking.id}
                          onClick={() => handleCancelBooking(booking.id)}
                          className="rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {checkoutBooking && (
        <CheckoutModal
          booking={checkoutBooking}
          eventInfo={
            isPopulatedEvent(checkoutBooking.event)
              ? checkoutBooking.event
              : null
          }
          submitting={checkoutSubmitting}
          onClose={() => setCheckoutBooking(null)}
          onSubmitPayment={handleCheckoutSubmit}
        />
      )}
    </div>
  );
};
