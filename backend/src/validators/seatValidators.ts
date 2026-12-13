import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { SEAT_CONSTRAINTS } from '../models/Seat';

const eventIdParams = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid event ID format'),
});

const seatNumberField = z
  .string()
  .trim()
  .toUpperCase()
  .min(
    SEAT_CONSTRAINTS.SEAT_NUMBER_MIN_LENGTH,
    'Seat number cannot be empty'
  )
  .max(
    SEAT_CONSTRAINTS.SEAT_NUMBER_MAX_LENGTH,
    `Seat number must be at most ${SEAT_CONSTRAINTS.SEAT_NUMBER_MAX_LENGTH} characters`
  );

const seatNumbersArray = z
  .array(seatNumberField)
  .min(1, 'At least one seat number is required');

export const createSeatsSchema: ValidationSchemas = {
  params: eventIdParams,
  body: z.object({
    seatNumbers: seatNumbersArray,
    section: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(SEAT_CONSTRAINTS.SECTION_MAX_LENGTH)
      .optional(),
  }),
};

export const seatSelectionSchema: ValidationSchemas = {
  params: eventIdParams,
  body: z.object({
    seatNumbers: seatNumbersArray,
  }),
};
