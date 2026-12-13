import mongoose from 'mongoose';
import { Event } from '../models/Event';
import { Seat, SeatDocument, SeatStatus } from '../models/Seat';
import { AppError } from '../utils/AppError';
import { assertValidObjectId, isDuplicateKeyError } from '../utils/mongoHelpers';

export interface SeatSummary {
  id: string;
  event: string;
  seatNumber: string;
  row?: string;
  section: string;
  status: SeatStatus;
  reservedBy?: string | null;
  reservedUntil?: Date | null;
}

const EVENT_NOT_FOUND_MESSAGE = 'Event not found';
const DEFAULT_RESERVATION_MINUTES = 10;

const normalizeSeatNumbers = (seatNumbers: string[]): string[] => {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const seat of seatNumbers) {
    const clean = seat.trim().toUpperCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
  }

  return normalized;
};

const toSeatSummary = (seat: SeatDocument): SeatSummary => ({
  id: String(seat._id),
  event: String(seat.event),
  seatNumber: seat.seatNumber,
  ...(seat.row ? { row: seat.row } : {}),
  section: seat.section,
  status: seat.status,
  reservedBy: seat.reservedBy ? String(seat.reservedBy) : null,
  reservedUntil: seat.reservedUntil ?? null,
});

const assertEventExists = async (eventId: string) => {
  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }
  return event;
};

/**
 * Releases any seat reservations whose reservedUntil timestamp has passed.
 */
export const releaseExpiredSeatReservations = async (
  eventId: string,
  now: Date = new Date()
): Promise<void> => {
  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);

  await Seat.updateMany(
    {
      event: eventId,
      status: SeatStatus.RESERVED,
      reservedUntil: { $lte: now },
    },
    {
      $set: {
        status: SeatStatus.AVAILABLE,
        reservedBy: null,
        reservedUntil: null,
      },
    }
  );
};

/**
 * Creates named seats for an event while preventing duplicate seat numbers.
 */
export const createEventSeats = async (
  eventId: string,
  seatNumbers: string[],
  section = 'standard'
): Promise<SeatSummary[]> => {
  await assertEventExists(eventId);

  const uniqueSeatNumbers = normalizeSeatNumbers(seatNumbers);
  if (uniqueSeatNumbers.length === 0) {
    throw new AppError('At least one valid seat number is required', 400);
  }

  const existing = await Seat.find({
    event: eventId,
    seatNumber: { $in: uniqueSeatNumbers },
  });

  if (existing.length > 0) {
    throw new AppError('One or more seat numbers already exist for this event', 409);
  }

  try {
    const eventObjectId = new mongoose.Types.ObjectId(eventId);
    const createdSeats = await Seat.insertMany(
      uniqueSeatNumbers.map((seatNumber) => ({
        event: eventObjectId,
        seatNumber,
        section: section.trim().toLowerCase(),
        status: SeatStatus.AVAILABLE,
      }))
    );

    return createdSeats.map((seat) => toSeatSummary(seat as unknown as SeatDocument));
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        'One or more seat numbers already exist for this event',
        409
      );
    }
    throw error;
  }
};

/**
 * Lists all available seats for an event after releasing expired reservations.
 */
export const listAvailableSeats = async (
  eventId: string,
  now: Date = new Date()
): Promise<SeatSummary[]> => {
  await assertEventExists(eventId);
  await releaseExpiredSeatReservations(eventId, now);

  const seats = await Seat.find({
    event: eventId,
    status: SeatStatus.AVAILABLE,
  }).sort({ seatNumber: 1 });

  return seats.map(toSeatSummary);
};

/**
 * Temporarily reserves selected seats atomically for a user with an expiration time.
 */
export const reserveSeats = async (
  userId: string,
  eventId: string,
  seatNumbers: string[],
  now: Date = new Date(),
  ttlMinutes: number = DEFAULT_RESERVATION_MINUTES
): Promise<SeatSummary[]> => {
  const event = await assertEventExists(eventId);
  if (event.dateTime <= now) {
    throw new AppError('Cannot reserve seats for a past event', 400);
  }

  const uniqueSeatNumbers = normalizeSeatNumbers(seatNumbers);
  if (uniqueSeatNumbers.length === 0) {
    throw new AppError('At least one valid seat number is required', 400);
  }

  await releaseExpiredSeatReservations(eventId, now);

  const reservedUntil = new Date(now.getTime() + ttlMinutes * 60_000);
  const reservedSeats: SeatDocument[] = [];

  for (const seatNumber of uniqueSeatNumbers) {
    const reserved = await Seat.findOneAndUpdate(
      {
        event: eventId,
        seatNumber,
        status: SeatStatus.AVAILABLE,
      },
      {
        $set: {
          status: SeatStatus.RESERVED,
          reservedBy: userId,
          reservedUntil,
        },
      },
      { new: true }
    );

    if (!reserved) {
      if (reservedSeats.length > 0) {
        await Seat.updateMany(
          {
            event: eventId,
            seatNumber: { $in: reservedSeats.map((s) => s.seatNumber) },
            reservedBy: userId,
            status: SeatStatus.RESERVED,
          },
          {
            $set: {
              status: SeatStatus.AVAILABLE,
              reservedBy: null,
              reservedUntil: null,
            },
          }
        );
      }

      throw new AppError(
        `Seat ${seatNumber} is unavailable or already reserved`,
        409
      );
    }

    reservedSeats.push(reserved);
  }

  return reservedSeats.map(toSeatSummary);
};

/**
 * Confirms seats currently reserved by the user, marking them as booked.
 */
export const confirmReservedSeats = async (
  userId: string,
  eventId: string,
  seatNumbers: string[],
  now: Date = new Date()
): Promise<SeatSummary[]> => {
  await assertEventExists(eventId);
  await releaseExpiredSeatReservations(eventId, now);

  const uniqueSeatNumbers = normalizeSeatNumbers(seatNumbers);
  const confirmedSeats: SeatDocument[] = [];

  for (const seatNumber of uniqueSeatNumbers) {
    const confirmed = await Seat.findOneAndUpdate(
      {
        event: eventId,
        seatNumber,
        status: SeatStatus.RESERVED,
        reservedBy: userId,
        reservedUntil: { $gt: now },
      },
      {
        $set: {
          status: SeatStatus.BOOKED,
          reservedUntil: null,
        },
      },
      { new: true }
    );

    if (!confirmed) {
      if (confirmedSeats.length > 0) {
        await Seat.updateMany(
          {
            event: eventId,
            seatNumber: { $in: confirmedSeats.map((s) => s.seatNumber) },
            reservedBy: userId,
            status: SeatStatus.BOOKED,
          },
          {
            $set: {
              status: SeatStatus.RESERVED,
            },
          }
        );
      }

      throw new AppError(
        `Seat ${seatNumber} reservation expired or does not belong to you`,
        409
      );
    }

    confirmedSeats.push(confirmed);
  }

  return confirmedSeats.map(toSeatSummary);
};

/**
 * Releases seats currently reserved by the authenticated user back to available.
 */
export const releaseReservedSeats = async (
  userId: string,
  eventId: string,
  seatNumbers: string[]
): Promise<void> => {
  await assertEventExists(eventId);
  const uniqueSeatNumbers = normalizeSeatNumbers(seatNumbers);

  await Seat.updateMany(
    {
      event: eventId,
      seatNumber: { $in: uniqueSeatNumbers },
      status: SeatStatus.RESERVED,
      reservedBy: userId,
    },
    {
      $set: {
        status: SeatStatus.AVAILABLE,
        reservedBy: null,
        reservedUntil: null,
      },
    }
  );
};
