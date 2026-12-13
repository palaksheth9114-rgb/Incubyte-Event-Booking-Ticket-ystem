import { Booking, BookingDocument, BookingStatus } from '../models/Booking';
import { Event } from '../models/Event';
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
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new AppError(
      'Ticket count must be a whole number of at least 1',
      400
    );
  }

  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);

  const existingEvent = await Event.findById(eventId);
  if (!existingEvent) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }

  if (existingEvent.dateTime <= now) {
    throw new AppError('Cannot book tickets for a past event', 400);
  }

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

  const totalPrice = Number((reservedEvent.ticketPrice * tickets).toFixed(2));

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
    await Event.findByIdAndUpdate(eventId, {
      $inc: { seatsAvailable: tickets },
    });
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
  assertValidObjectId(bookingId, BOOKING_NOT_FOUND_MESSAGE);

  const existingBooking = await Booking.findById(bookingId);
  if (!existingBooking) {
    throw new AppError(BOOKING_NOT_FOUND_MESSAGE, 404);
  }

  if (String(existingBooking.user) !== userId) {
    throw new AppError(
      'Forbidden: you can only cancel your own bookings',
      403
    );
  }

  if (existingBooking.status === BookingStatus.CANCELLED) {
    throw new AppError('Booking is already cancelled', 400);
  }

  const event = await Event.findById(existingBooking.event);
  if (!event) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }

  if (event.dateTime <= now) {
    throw new AppError(
      'Cannot cancel booking after the event has started',
      400
    );
  }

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
    throw new AppError('Booking is already cancelled', 400);
  }

  const updatedEvent = await Event.findByIdAndUpdate(
    existingBooking.event,
    { $inc: { seatsAvailable: existingBooking.tickets } },
    { new: true }
  );

  return {
    booking: toBookingSummary(cancelledBooking),
    ...(updatedEvent ? { seatsAvailable: updatedEvent.seatsAvailable } : {}),
  };
};
