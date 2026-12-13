import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { EVENT_CONSTRAINTS } from '../models/Event';

const idParams = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid event ID format'),
});

const boundedString = (label: string, minLength: number, maxLength: number) =>
  z
    .string()
    .trim()
    .min(minLength, `${label} must be at least ${minLength} characters long`)
    .max(maxLength, `${label} must be at most ${maxLength} characters long`);

const eventBodyObject = z.object({
  eventCode: boundedString(
    'Event code',
    EVENT_CONSTRAINTS.CODE_MIN_LENGTH,
    EVENT_CONSTRAINTS.CODE_MAX_LENGTH
  ).toUpperCase(),
  name: boundedString(
    'Event name',
    EVENT_CONSTRAINTS.NAME_MIN_LENGTH,
    EVENT_CONSTRAINTS.NAME_MAX_LENGTH
  ),
  venue: boundedString(
    'Venue',
    EVENT_CONSTRAINTS.VENUE_MIN_LENGTH,
    EVENT_CONSTRAINTS.VENUE_MAX_LENGTH
  ),
  category: boundedString(
    'Category',
    EVENT_CONSTRAINTS.CATEGORY_MIN_LENGTH,
    EVENT_CONSTRAINTS.CATEGORY_MAX_LENGTH
  ).toLowerCase(),
  dateTime: z.coerce.date({
    message: 'Please provide a valid event date and time',
  }),
  ticketPrice: z
    .number({ message: 'Ticket price must be a number' })
    .min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z
    .number({ message: 'Seats available must be a whole number' })
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

export const eventIdParamSchema: ValidationSchemas = {
  params: idParams,
};

export const createEventSchema: ValidationSchemas = {
  body: eventBodyObject,
};

export const updateEventSchema: ValidationSchemas = {
  params: idParams,
  body: eventBodyObject
    .partial()
    .refine((data) => Object.values(data).some((val) => val !== undefined), {
      message: 'At least one event field must be provided for update',
    }),
};

export const searchEventsSchema: ValidationSchemas = {
  query: z
    .object({
      name: z.string().trim().min(1).optional(),
      venue: z.string().trim().min(1).optional(),
      category: z.string().trim().toLowerCase().min(1).optional(),
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
      minPrice: z.coerce.number().min(0).optional(),
      maxPrice: z.coerce.number().min(0).optional(),
    })
    .refine(
      (q) => !(q.startDate && q.endDate && q.startDate > q.endDate),
      { message: 'startDate must be before or equal to endDate' }
    )
    .refine(
      (q) =>
        !(
          q.minPrice !== undefined &&
          q.maxPrice !== undefined &&
          q.minPrice > q.maxPrice
        ),
      { message: 'minPrice must be less than or equal to maxPrice' }
    ),
};

export const addSeatsSchema: ValidationSchemas = {
  params: idParams,
  body: z.object({
    seats: z
      .number({ message: 'Seats must be a whole number' })
      .int('Seats must be a whole number')
      .min(1, 'Seats to add must be at least 1'),
  }),
};
