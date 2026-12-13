import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { BOOKING_CONSTRAINTS } from '../models/Booking';

const objectIdParam = (label: string) =>
  z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, `Invalid ${label} ID format`),
  });

export const bookTicketsSchema: ValidationSchemas = {
  params: objectIdParam('event'),
  body: z.object({
    tickets: z
      .number({ message: 'Tickets must be a whole number' })
      .int('Tickets must be a whole number')
      .min(
        BOOKING_CONSTRAINTS.MIN_TICKETS,
        `At least ${BOOKING_CONSTRAINTS.MIN_TICKETS} ticket must be booked`
      ),
  }),
};

export const bookingIdParamSchema: ValidationSchemas = {
  params: objectIdParam('booking'),
};
