import mongoose from 'mongoose';
import { Event } from '../models/Event';
import {
  SEAT_CONSTRAINTS,
  Seat,
  SeatDocument,
  SeatStatus,
} from '../models/Seat';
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
const DUPLICATE_SEATS_MESSAGE =
  'One or more seat numbers already exist for this event';
const DEFAULT_RESERVATION_MINUTES = 10;

const AVAILABLE_SEAT_RESET = {
  status: SeatStatus.AVAILABLE,
  reservedBy: null,
  reservedUntil: null,
} as const;

const requireUniqueSeatNumbers = (seatNumbers: string[]): string[] => {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const seat of seatNumbers) {
    const clean = seat.trim().toUpperCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
  }

  if (normalized.length === 0) {
    throw new AppError('At least one valid seat number is required', 400);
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

const updateSeatsAtomically = async (options: {
  eventId: string;
  seatNumbers: string[];
  matchFilter: (seatNumber: string) => Record<string, unknown>;
  updateSet: Record<string, unknown>;
  rollbackFilter: (updatedSeatNumbers: string[]) => Record<string, unknown>;
  rollbackSet: Record<string, unknown>;
  conflictMessage: (seatNumber: string) => string;
}): Promise<SeatDocument[]> => {
  const updatedSeats: SeatDocument[] = [];

  for (const seatNumber of options.seatNumbers) {
    const updated = await Seat.findOneAndUpdate(
      options.matchFilter(seatNumber),
      { $set: options.updateSet },
      { new: true }
    );

    if (!updated) {
      if (updatedSeats.length > 0) {
        await Seat.updateMany(
          options.rollbackFilter(updatedSeats.map((s) => s.seatNumber)),
          { $set: options.rollbackSet }
        );
      }

      throw new AppError(options.conflictMessage(seatNumber), 409);
    }

    updatedSeats.push(updated);
  }

  return updatedSeats;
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
    { $set: AVAILABLE_SEAT_RESET }
  );
};

/**
 * Creates named seats for an event while preventing duplicate seat numbers.
 */
export const createEventSeats = async (
  eventId: string,
  seatNumbers: string[],
  section: string = SEAT_CONSTRAINTS.DEFAULT_SECTION
): Promise<SeatSummary[]> => {
  await assertEventExists(eventId);
  const uniqueSeatNumbers = requireUniqueSeatNumbers(seatNumbers);

  const existing = await Seat.find({
    event: eventId,
    seatNumber: { $in: uniqueSeatNumbers },
  });

  if (existing.length > 0) {
    throw new AppError(DUPLICATE_SEATS_MESSAGE, 409);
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

    return createdSeats.map((seat) =>
      toSeatSummary(seat as unknown as SeatDocument)
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(DUPLICATE_SEATS_MESSAGE, 409);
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

  const uniqueSeatNumbers = requireUniqueSeatNumbers(seatNumbers);
  await releaseExpiredSeatReservations(eventId, now);

  const reservedUntil = new Date(now.getTime() + ttlMinutes * 60_000);
  const reservedSeats = await updateSeatsAtomically({
    eventId,
    seatNumbers: uniqueSeatNumbers,
    matchFilter: (seatNumber) => ({
      event: eventId,
      seatNumber,
      status: SeatStatus.AVAILABLE,
    }),
    updateSet: {
      status: SeatStatus.RESERVED,
      reservedBy: userId,
      reservedUntil,
    },
    rollbackFilter: (seatList) => ({
      event: eventId,
      seatNumber: { $in: seatList },
      reservedBy: userId,
      status: SeatStatus.RESERVED,
    }),
    rollbackSet: AVAILABLE_SEAT_RESET,
    conflictMessage: (seatNumber) =>
      `Seat ${seatNumber} is unavailable or already reserved`,
  });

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

  const uniqueSeatNumbers = requireUniqueSeatNumbers(seatNumbers);
  const confirmedSeats = await updateSeatsAtomically({
    eventId,
    seatNumbers: uniqueSeatNumbers,
    matchFilter: (seatNumber) => ({
      event: eventId,
      seatNumber,
      status: SeatStatus.RESERVED,
      reservedBy: userId,
      reservedUntil: { $gt: now },
    }),
    updateSet: {
      status: SeatStatus.BOOKED,
      reservedUntil: null,
    },
    rollbackFilter: (seatList) => ({
      event: eventId,
      seatNumber: { $in: seatList },
      reservedBy: userId,
      status: SeatStatus.BOOKED,
    }),
    rollbackSet: { status: SeatStatus.RESERVED },
    conflictMessage: (seatNumber) =>
      `Seat ${seatNumber} reservation expired or does not belong to you`,
  });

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
  const uniqueSeatNumbers = requireUniqueSeatNumbers(seatNumbers);

  await Seat.updateMany(
    {
      event: eventId,
      seatNumber: { $in: uniqueSeatNumbers },
      status: SeatStatus.RESERVED,
      reservedBy: userId,
    },
    { $set: AVAILABLE_SEAT_RESET }
  );
};
