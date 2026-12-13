import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';

const eventIdParams = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid event ID format'),
});

const seatNumbersBody = z.object({
  seatNumbers: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .min(1, 'Seat number cannot be empty')
        .max(20, 'Seat number must be at most 20 characters')
    )
    .min(1, 'At least one seat number is required'),
});

export const createSeatsSchema: ValidationSchemas = {
  params: eventIdParams,
  body: z.object({
    seatNumbers: seatNumbersBody.shape.seatNumbers,
    section: z.string().trim().toLowerCase().min(1).max(50).optional(),
  }),
};

export const seatSelectionSchema: ValidationSchemas = {
  params: eventIdParams,
  body: seatNumbersBody,
};
