import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  bookTicketsRequest,
  confirmSeatsRequest,
  getEventByIdRequest,
  listEventSeatsRequest,
  releaseSeatsRequest,
  reserveSeatsRequest,
} from '../api/eventApi';
import { Alert } from '../components/Alert';
import { BookingItem, EventItem, SeatItem } from '../types/api';
import { getCategoryTheme } from '../utils/eventTheme';
import {
  formatCurrency,
  formatDateTime,
  getErrorMessage,
} from '../utils/formatters';

export const EventDetailPage = () => {
  const { id } = useParams<{ id: string }>();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [reservedSeats, setReservedSeats] = useState<SeatItem[]>([]);

  const [tickets, setTickets] = useState('1');
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [seatActionLoading, setSeatActionLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastBooking, setLastBooking] = useState<BookingItem | null>(null);

  const loadDetails = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [eventData, seatData] = await Promise.all([
        getEventByIdRequest(id),
        listEventSeatsRequest(id).catch(() => []),
      ]);
      setEvent(eventData);
      setSeats(seatData);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const parsedTickets = Number(tickets);
  const estimatedTotal =
    event && Number.isFinite(parsedTickets) && parsedTickets > 0
      ? event.ticketPrice * parsedTickets
      : 0;

  const handleBookTickets = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!event || !id) return;

    setError(null);
    setSuccess(null);

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Tickets must be a whole number of at least 1.');
      return;
    }

    setBookingLoading(true);
    try {
      const result = await bookTicketsRequest(id, parsedTickets);
      setLastBooking(result.booking);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              seatsAvailable:
                result.seatsAvailable ??
                Math.max(0, prev.seatsAvailable - parsedTickets),
            }
          : prev
      );
      setSuccess(
        `Booking held for ${result.booking.tickets} ticket(s) (${formatCurrency(
          result.booking.totalPrice
        )}). Complete GPay / UPI / Card payment to confirm your ticket.`
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to book tickets.'));
    } finally {
      setBookingLoading(false);
    }
  };

  const toggleSeatSelection = (seatNumber: string) => {
    setSelectedSeats((prev) =>
      prev.includes(seatNumber)
        ? prev.filter((item) => item !== seatNumber)
        : [...prev, seatNumber]
    );
  };

  const refreshAvailableSeats = async () => {
    if (!id) return;
    const updatedSeats = await listEventSeatsRequest(id).catch(() => []);
    setSeats(updatedSeats);
  };

  const handleReserveSeats = async () => {
    if (!id || selectedSeats.length === 0) return;
    setError(null);
    setSuccess(null);
    setSeatActionLoading(true);
    try {
      const reserved = await reserveSeatsRequest(id, selectedSeats);
      setReservedSeats(reserved);
      setSelectedSeats([]);
      await refreshAvailableSeats();
      setSuccess(
        `Temporarily reserved seat(s): ${reserved
          .map((s) => s.seatNumber)
          .join(', ')}. Confirm below before expiration.`
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reserve selected seats.'));
    } finally {
      setSeatActionLoading(false);
    }
  };

  const handleConfirmReserved = async () => {
    if (!id || reservedSeats.length === 0) return;
    setError(null);
    setSuccess(null);
    setSeatActionLoading(true);
    try {
      const seatNumbers = reservedSeats.map((s) => s.seatNumber);
      await confirmSeatsRequest(id, seatNumbers);
      setReservedSeats([]);
      await refreshAvailableSeats();
      setSuccess(`Confirmed seat(s): ${seatNumbers.join(', ')}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to confirm reserved seats.'));
    } finally {
      setSeatActionLoading(false);
    }
  };

  const handleReleaseReserved = async () => {
    if (!id || reservedSeats.length === 0) return;
    setError(null);
    setSuccess(null);
    setSeatActionLoading(true);
    try {
      const seatNumbers = reservedSeats.map((s) => s.seatNumber);
      await releaseSeatsRequest(id, seatNumbers);
      setReservedSeats([]);
      await refreshAvailableSeats();
      setSuccess(`Released seat(s): ${seatNumbers.join(', ')}.`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to release reserved seats.'));
    } finally {
      setSeatActionLoading(false);
    }
  };

  if (loading) {
    return (
      <section className="max-w-5xl mx-auto py-12 px-4 text-center text-sm text-slate-500">
        Loading event details...
      </section>
    );
  }

  if (!event) {
    return (
      <section className="max-w-3xl mx-auto py-12 px-4 space-y-4">
        <Alert variant="error" message={error ?? 'Event not found.'} />
        <Link
          to="/events"
          className="text-sm font-semibold text-purple-700 hover:underline"
        >
          Back to Events
        </Link>
      </section>
    );
  }

  const theme = getCategoryTheme(event.category, event.eventCode);

  return (
    <div>
      <section
        className={`relative overflow-hidden bg-gradient-to-br ${theme.bannerGradient} text-white py-12 px-4 sm:px-6`}
      >
        <img
          src={theme.imageUrl}
          alt={event.name}
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/65 to-slate-950/50" />
        <div className="relative z-10 max-w-5xl mx-auto space-y-4">
          <Link
            to="/events"
            className="inline-block text-sm font-semibold text-white/80 hover:text-white"
          >
            &larr; Back to Upcoming Events
          </Link>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-mono font-semibold text-white/80">
                {event.eventCode}
              </span>
              <h1 className="text-3xl sm:text-4xl font-black mt-1">
                {event.name}
              </h1>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide ${theme.badgeClasses}`}
            >
              {event.category}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/15 text-sm">
            <div>
              <p className="text-white/70">Venue</p>
              <p className="font-bold text-white">{event.venue}</p>
            </div>
            <div>
              <p className="text-white/70">Date &amp; Time</p>
              <p className="font-bold text-white">
                {formatDateTime(event.dateTime)}
              </p>
            </div>
            <div>
              <p className="text-white/70">Price / Availability</p>
              <p className="font-bold text-white">
                {formatCurrency(event.ticketPrice)} &bull; {event.seatsAvailable}{' '}
                seats left
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto py-8 px-4 sm:px-6 space-y-6">
        {error && <Alert variant="error" message={error} />}
        {success && (
          <div className="space-y-3">
            <Alert variant="success" message={success} />
            {lastBooking && (
              <Link
                to={`/bookings?pay=${lastBooking.id}`}
                className="inline-block rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-95"
              >
                Proceed to Payment (GPay / UPI / Card)
              </Link>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleBookTickets}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
          >
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Book Tickets
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Instant confirmation with inventory reservation.
              </p>
            </div>

            <div>
              <label
                htmlFor="ticket-count"
                className="block text-sm font-medium text-slate-700"
              >
                Number of Tickets
              </label>
              <input
                id="ticket-count"
                type="number"
                min="1"
                step="1"
                value={tickets}
                onChange={(e) => setTickets(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-purple-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-600 font-medium">Total Price</span>
              <span className="text-xl font-black text-slate-900">
                {formatCurrency(estimatedTotal)}
              </span>
            </div>

            <button
              type="submit"
              disabled={bookingLoading || event.seatsAvailable === 0}
              className="w-full rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow hover:opacity-95 disabled:opacity-60 transition"
            >
              {event.seatsAvailable === 0
                ? 'Sold Out'
                : bookingLoading
                ? 'Booking...'
                : 'Confirm Booking'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Seat Map &amp; Reservations
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Pick numbered seats for a 10-minute temporary hold before confirming.
              </p>
            </div>

            {seats.length === 0 && reservedSeats.length === 0 ? (
              <p className="text-sm text-slate-500">
                No individual numbered seats are configured for this event. Use
                general ticket booking on the left.
              </p>
            ) : (
              <>
                <div className="rounded-lg bg-slate-900 text-white text-[11px] font-bold tracking-widest uppercase text-center py-1.5">
                  Stage / Front Screen
                </div>

                {seats.length > 0 && (
                  <div>
                    <div className="flex flex-wrap gap-2">
                      {seats.map((seat) => {
                        const isSelected = selectedSeats.includes(seat.seatNumber);
                        return (
                          <button
                            key={seat.id}
                            type="button"
                            onClick={() => toggleSeatSelection(seat.seatNumber)}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                              isSelected
                                ? 'border-purple-600 bg-purple-600 text-white shadow'
                                : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-purple-400'
                            }`}
                          >
                            {seat.seatNumber} ({seat.section})
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={seatActionLoading || selectedSeats.length === 0}
                      onClick={handleReserveSeats}
                      className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      Reserve Selected ({selectedSeats.length})
                    </button>
                  </div>
                )}

                {reservedSeats.length > 0 && (
                  <div className="rounded-xl border border-purple-200 bg-purple-50 p-4 space-y-3">
                    <p className="text-xs font-bold text-purple-900">
                      Your Reserved Seats:{' '}
                      {reservedSeats.map((s) => s.seatNumber).join(', ')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={seatActionLoading}
                        onClick={handleConfirmReserved}
                        className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Confirm Reserved
                      </button>
                      <button
                        type="button"
                        disabled={seatActionLoading}
                        onClick={handleReleaseReserved}
                        className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Release Seats
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
