import {
  BOOKING_CONSTRAINTS,
  Booking,
  BookingDocument,
  BookingStatus,
} from '../models/Booking';
import { Event, EventDocument } from '../models/Event';
import { AppError } from '../utils/AppError';
import { assertValidObjectId } from '../utils/mongoHelpers';

export interface BookingSummary {
  id: string;
  user: string;
  event: unknown;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface BookingActionResult {
  booking: BookingSummary;
  seatsAvailable?: number;
}

const BOOKING_NOT_FOUND_MESSAGE = 'Booking not found';
const EVENT_NOT_FOUND_MESSAGE = 'Event not found';
const ALREADY_CANCELLED_MESSAGE = 'Booking is already cancelled';

const calculateTotalPrice = (ticketPrice: number, tickets: number): number =>
  Number((ticketPrice * tickets).toFixed(2));

const formatEventField = (eventField: unknown): unknown => {
  if (
    eventField &&
    typeof eventField === 'object' &&
    '_id' in eventField &&
    'eventCode' in eventField
  ) {
    const populated = eventField as Record<string, unknown>;
    return {
      id: String(populated._id),
      eventCode: populated.eventCode,
      name: populated.name,
      venue: populated.venue,
      category: populated.category,
      dateTime: populated.dateTime,
      ticketPrice: populated.ticketPrice,
      seatsAvailable: populated.seatsAvailable,
    };
  }

  return String(eventField);
};

const toBookingSummary = (booking: BookingDocument): BookingSummary => ({
  id: String(booking._id),
  user: String(booking.user),
  event: formatEventField(booking.event),
  tickets: booking.tickets,
  totalPrice: booking.totalPrice,
  bookedAt: booking.bookedAt,
  status: booking.status,
  ...(booking.createdAt ? { createdAt: booking.createdAt } : {}),
  ...(booking.updatedAt ? { updatedAt: booking.updatedAt } : {}),
});

const findEventOrThrow = async (eventId: string): Promise<EventDocument> => {
  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }
  return event;
};

const findBookingOrThrow = async (
  bookingId: string
): Promise<BookingDocument> => {
  assertValidObjectId(bookingId, BOOKING_NOT_FOUND_MESSAGE);
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError(BOOKING_NOT_FOUND_MESSAGE, 404);
  }
  return booking;
};

const assertEventInFuture = (
  eventDateTime: Date,
  now: Date,
  message: string
): void => {
  if (eventDateTime <= now) {
    throw new AppError(message, 400);
  }
};

const adjustEventSeats = async (
  eventId: unknown,
  delta: number
): Promise<EventDocument | null> =>
  Event.findByIdAndUpdate(
    eventId,
    { $inc: { seatsAvailable: delta } },
    { new: true }
  );

/**
 * Books whole-number tickets for an upcoming event using an atomic seat reservation
 * to prevent overbooking under concurrent requests.
 */
export const bookEventTickets = async (
  userId: string,
  eventId: string,
  tickets: number,
  now: Date = new Date()
): Promise<BookingActionResult> => {
  if (!Number.isInteger(tickets) || tickets < BOOKING_CONSTRAINTS.MIN_TICKETS) {
    throw new AppError(
      `Ticket count must be a whole number of at least ${BOOKING_CONSTRAINTS.MIN_TICKETS}`,
      400
    );
  }

  const existingEvent = await findEventOrThrow(eventId);
  assertEventInFuture(
    existingEvent.dateTime,
    now,
    'Cannot book tickets for a past event'
  );

  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      dateTime: { $gt: now },
      seatsAvailable: { $gte: tickets },
    },
    { $inc: { seatsAvailable: -tickets } },
    { new: true }
  );

  if (!reservedEvent) {
    throw new AppError('Not enough seats available for this event', 400);
  }

  const totalPrice = calculateTotalPrice(reservedEvent.ticketPrice, tickets);

  try {
    const booking = await Booking.create({
      user: userId,
      event: eventId,
      tickets,
      totalPrice,
      bookedAt: now,
      status: BookingStatus.CONFIRMED,
    });

    return {
      booking: toBookingSummary(booking),
      seatsAvailable: reservedEvent.seatsAvailable,
    };
  } catch (error) {
    await adjustEventSeats(eventId, tickets);
    throw error;
  }
};

/**
 * Retrieves all bookings belonging to the authenticated user.
 */
export const getUserBookings = async (
  userId: string
): Promise<BookingSummary[]> => {
  const bookings = await Booking.find({ user: userId })
    .populate('event')
    .sort({ bookedAt: -1 });

  return bookings.map(toBookingSummary);
};

/**
 * Cancels a user's confirmed booking before the event starts and restores seats.
 */
export const cancelUserBooking = async (
  userId: string,
  bookingId: string,
  now: Date = new Date()
): Promise<BookingActionResult> => {
  const existingBooking = await findBookingOrThrow(bookingId);

  if (String(existingBooking.user) !== userId) {
    throw new AppError(
      'Forbidden: you can only cancel your own bookings',
      403
    );
  }

  if (existingBooking.status === BookingStatus.CANCELLED) {
    throw new AppError(ALREADY_CANCELLED_MESSAGE, 400);
  }

  const event = await findEventOrThrow(String(existingBooking.event));
  assertEventInFuture(
    event.dateTime,
    now,
    'Cannot cancel booking after the event has started'
  );

  const cancelledBooking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      user: userId,
      status: BookingStatus.CONFIRMED,
    },
    { status: BookingStatus.CANCELLED },
    { new: true }
  );

  if (!cancelledBooking) {
    throw new AppError(ALREADY_CANCELLED_MESSAGE, 400);
  }

  const updatedEvent = await adjustEventSeats(
    existingBooking.event,
    existingBooking.tickets
  );

  return {
    booking: toBookingSummary(cancelledBooking),
    ...(updatedEvent ? { seatsAvailable: updatedEvent.seatsAvailable } : {}),
  };
};
