import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';

export const registerSchema: ValidationSchemas = {
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters long')
      .max(100, 'Name must be at most 100 characters long'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password must be at most 128 characters long'),
  }),
};

export const loginSchema: ValidationSchemas = {
  body: z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const updateProfileSchema: ValidationSchemas = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters long')
        .max(100, 'Name must be at most 100 characters long')
        .optional(),
      email: z
        .string()
        .trim()
        .toLowerCase()
        .email('Please provide a valid email address')
        .optional(),
    })
    .refine((data) => data.name !== undefined || data.email !== undefined, {
      message: 'At least one field (name or email) must be provided',
    }),
};
