import { Event, EventDocument } from '../models/Event';
import { AppError } from '../utils/AppError';
import {
  assertValidObjectId,
  escapeRegex,
  isDuplicateKeyError,
} from '../utils/mongoHelpers';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface SearchEventsFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const EVENT_NOT_FOUND_MESSAGE = 'Event not found';
const EVENT_CODE_CONFLICT_MESSAGE = 'Event code already exists';

const normalizeEventCode = (eventCode: string): string =>
  eventCode.trim().toUpperCase();

const normalizeCategory = (category: string): string =>
  category.trim().toLowerCase();

const createEventCodeConflictError = (): AppError =>
  new AppError(EVENT_CODE_CONFLICT_MESSAGE, 409);

const buildCaseInsensitiveRegex = (value: string) => ({
  $regex: escapeRegex(value.trim()),
  $options: 'i',
});

const buildRangeFilter = <T>(min?: T, max?: T): Record<string, T> | undefined => {
  if (min === undefined && max === undefined) {
    return undefined;
  }

  return {
    ...(min !== undefined ? { $gte: min } : {}),
    ...(max !== undefined ? { $lte: max } : {}),
  };
};

const toEventSummary = (event: EventDocument): EventSummary => ({
  id: String(event._id),
  eventCode: event.eventCode,
  name: event.name,
  venue: event.venue,
  category: event.category,
  dateTime: event.dateTime,
  ticketPrice: event.ticketPrice,
  seatsAvailable: event.seatsAvailable,
  ...(event.createdAt ? { createdAt: event.createdAt } : {}),
  ...(event.updatedAt ? { updatedAt: event.updatedAt } : {}),
});

const ensureEventCodeAvailable = async (
  eventCode: string,
  excludeEventId?: string
): Promise<void> => {
  const existing = await Event.findOne({ eventCode });
  if (!existing) {
    return;
  }

  if (!excludeEventId || String(existing._id) !== excludeEventId) {
    throw createEventCodeConflictError();
  }
};

const withDuplicateCodeHandling = async <T>(
  operation: () => Promise<T>
): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw createEventCodeConflictError();
    }
    throw error;
  }
};

const findEventOrThrow = async (eventId: string): Promise<EventDocument> => {
  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);

  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }

  return event;
};

const buildSearchQuery = (
  filters: SearchEventsFilters
): Record<string, unknown> => {
  const query: Record<string, unknown> = {};

  if (filters.name) {
    query.name = buildCaseInsensitiveRegex(filters.name);
  }
  if (filters.venue) {
    query.venue = buildCaseInsensitiveRegex(filters.venue);
  }
  if (filters.category) {
    query.category = normalizeCategory(filters.category);
  }

  const dateRange = buildRangeFilter(filters.startDate, filters.endDate);
  if (dateRange) {
    query.dateTime = dateRange;
  }

  const priceRange = buildRangeFilter(filters.minPrice, filters.maxPrice);
  if (priceRange) {
    query.ticketPrice = priceRange;
  }

  return query;
};

const applyEventUpdates = (
  event: EventDocument,
  updates: Omit<UpdateEventInput, 'eventCode'>
): void => {
  if (updates.name !== undefined) event.name = updates.name.trim();
  if (updates.venue !== undefined) event.venue = updates.venue.trim();
  if (updates.category !== undefined) {
    event.category = normalizeCategory(updates.category);
  }
  if (updates.dateTime !== undefined) event.dateTime = updates.dateTime;
  if (updates.ticketPrice !== undefined) {
    event.ticketPrice = updates.ticketPrice;
  }
  if (updates.seatsAvailable !== undefined) {
    event.seatsAvailable = updates.seatsAvailable;
  }
};

/**
 * Creates a new event after ensuring eventCode uniqueness.
 */
export const createEvent = async (
  input: CreateEventInput,
  createdBy?: string
): Promise<EventSummary> => {
  const normalizedCode = normalizeEventCode(input.eventCode);
  await ensureEventCodeAvailable(normalizedCode);

  const event = await withDuplicateCodeHandling(() =>
    Event.create({
      eventCode: normalizedCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: normalizeCategory(input.category),
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
      ...(createdBy ? { createdBy } : {}),
    })
  );

  return toEventSummary(event);
};

/**
 * Lists all upcoming events sorted chronologically.
 */
export const getUpcomingEvents = async (
  now: Date = new Date()
): Promise<EventSummary[]> => {
  const events = await Event.find({ dateTime: { $gt: now } }).sort({
    dateTime: 1,
  });
  return events.map(toEventSummary);
};

/**
 * Fetches a single event by its ID.
 */
export const getEventById = async (eventId: string): Promise<EventSummary> => {
  const event = await findEventOrThrow(eventId);
  return toEventSummary(event);
};

/**
 * Searches events by name, venue, category, date range, and/or price range.
 */
export const searchEvents = async (
  filters: SearchEventsFilters
): Promise<EventSummary[]> => {
  const query = buildSearchQuery(filters);
  const events = await Event.find(query).sort({ dateTime: 1 });
  return events.map(toEventSummary);
};

/**
 * Updates an event's details while enforcing unique eventCode constraints.
 */
export const updateEvent = async (
  eventId: string,
  updates: UpdateEventInput
): Promise<EventSummary> => {
  const event = await findEventOrThrow(eventId);

  if (updates.eventCode !== undefined) {
    const normalizedCode = normalizeEventCode(updates.eventCode);
    if (normalizedCode !== event.eventCode) {
      await ensureEventCodeAvailable(normalizedCode, String(event._id));
      event.eventCode = normalizedCode;
    }
  }

  applyEventUpdates(event, updates);
  await withDuplicateCodeHandling(() => event.save());

  return toEventSummary(event);
};

/**
 * Deletes an event by its ID.
 */
export const deleteEvent = async (eventId: string): Promise<void> => {
  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);

  const deleted = await Event.findByIdAndDelete(eventId);
  if (!deleted) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }
};

/**
 * Atomically adds seats to an existing event's available inventory.
 */
export const addSeatsToEvent = async (
  eventId: string,
  seats: number
): Promise<EventSummary> => {
  if (!Number.isInteger(seats) || seats < 1) {
    throw new AppError('Seats to add must be a whole number of at least 1', 400);
  }

  assertValidObjectId(eventId, EVENT_NOT_FOUND_MESSAGE);

  const updatedEvent = await Event.findByIdAndUpdate(
    eventId,
    { $inc: { seatsAvailable: seats } },
    { new: true, runValidators: true }
  );

  if (!updatedEvent) {
    throw new AppError(EVENT_NOT_FOUND_MESSAGE, 404);
  }

  return toEventSummary(updatedEvent);
};
