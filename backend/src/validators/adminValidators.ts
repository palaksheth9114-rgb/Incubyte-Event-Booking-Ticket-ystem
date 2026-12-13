import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { BookingStatus } from '../models/Booking';
import { UserRole } from '../models/User';

export const updateUserRoleSchema: ValidationSchemas = {
  params: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid user ID format'),
  }),
  body: z.object({
    role: z.nativeEnum(UserRole, {
      message: 'Role must be either user or admin',
    }),
  }),
};

export const adminBookingsQuerySchema: ValidationSchemas = {
  query: z.object({
    status: z.nativeEnum(BookingStatus).optional(),
  }),
};
