import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { USER_CONSTRAINTS } from '../models/User';

const MAX_PASSWORD_LENGTH = 128;

const nameField = z
  .string()
  .trim()
  .min(
    USER_CONSTRAINTS.NAME_MIN_LENGTH,
    `Name must be at least ${USER_CONSTRAINTS.NAME_MIN_LENGTH} characters long`
  )
  .max(
    USER_CONSTRAINTS.NAME_MAX_LENGTH,
    `Name must be at most ${USER_CONSTRAINTS.NAME_MAX_LENGTH} characters long`
  );

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address');

export const registerSchema: ValidationSchemas = {
  body: z.object({
    name: nameField,
    email: emailField,
    password: z
      .string()
      .min(
        USER_CONSTRAINTS.PASSWORD_MIN_LENGTH,
        `Password must be at least ${USER_CONSTRAINTS.PASSWORD_MIN_LENGTH} characters long`
      )
      .max(
        MAX_PASSWORD_LENGTH,
        `Password must be at most ${MAX_PASSWORD_LENGTH} characters long`
      ),
  }),
};

export const loginSchema: ValidationSchemas = {
  body: z.object({
    email: emailField,
    password: z.string().min(1, 'Password is required'),
  }),
};

export const updateProfileSchema: ValidationSchemas = {
  body: z
    .object({
      name: nameField.optional(),
      email: emailField.optional(),
    })
    .refine((data) => data.name !== undefined || data.email !== undefined, {
      message: 'At least one field (name or email) must be provided',
    }),
};
