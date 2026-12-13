import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { EVENT_CONSTRAINTS } from '../models/Event';

const objectIdField = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, 'Invalid event ID format');

const eventBodyObject = z.object({
  eventCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(
      EVENT_CONSTRAINTS.CODE_MIN_LENGTH,
      `Event code must be at least ${EVENT_CONSTRAINTS.CODE_MIN_LENGTH} characters long`
    )
    .max(
      EVENT_CONSTRAINTS.CODE_MAX_LENGTH,
      `Event code must be at most ${EVENT_CONSTRAINTS.CODE_MAX_LENGTH} characters long`
    ),
  name: z
    .string()
    .trim()
    .min(
      EVENT_CONSTRAINTS.NAME_MIN_LENGTH,
      `Event name must be at least ${EVENT_CONSTRAINTS.NAME_MIN_LENGTH} characters long`
    )
    .max(
      EVENT_CONSTRAINTS.NAME_MAX_LENGTH,
      `Event name must be at most ${EVENT_CONSTRAINTS.NAME_MAX_LENGTH} characters long`
    ),
  venue: z
    .string()
    .trim()
    .min(
      EVENT_CONSTRAINTS.VENUE_MIN_LENGTH,
      `Venue must be at least ${EVENT_CONSTRAINTS.VENUE_MIN_LENGTH} characters long`
    )
    .max(
      EVENT_CONSTRAINTS.VENUE_MAX_LENGTH,
      `Venue must be at most ${EVENT_CONSTRAINTS.VENUE_MAX_LENGTH} characters long`
    ),
  category: z
    .string()
    .trim()
    .toLowerCase()
    .min(
      EVENT_CONSTRAINTS.CATEGORY_MIN_LENGTH,
      `Category must be at least ${EVENT_CONSTRAINTS.CATEGORY_MIN_LENGTH} characters long`
    )
    .max(
      EVENT_CONSTRAINTS.CATEGORY_MAX_LENGTH,
      `Category must be at most ${EVENT_CONSTRAINTS.CATEGORY_MAX_LENGTH} characters long`
    ),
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
  params: z.object({
    id: objectIdField,
  }),
};

export const createEventSchema: ValidationSchemas = {
  body: eventBodyObject,
};

export const updateEventSchema: ValidationSchemas = {
  params: z.object({
    id: objectIdField,
  }),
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
  params: z.object({
    id: objectIdField,
  }),
  body: z.object({
    seats: z
      .number({ message: 'Seats must be a whole number' })
      .int('Seats must be a whole number')
      .min(1, 'Seats to add must be at least 1'),
  }),
};
