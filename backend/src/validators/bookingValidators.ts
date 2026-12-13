import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';

export const bookTicketsSchema: ValidationSchemas = {
  params: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid event ID format'),
  }),
  body: z.object({
    tickets: z
      .number({ message: 'Tickets must be a whole number' })
      .int('Tickets must be a whole number')
      .min(1, 'At least 1 ticket must be booked'),
  }),
};

export const bookingIdParamSchema: ValidationSchemas = {
  params: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid booking ID format'),
  }),
};
