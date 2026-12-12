import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { AppError } from '../utils/AppError';

type ValidationTarget = 'body' | 'query' | 'params';

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export interface ValidationErrorDetail {
  target: ValidationTarget;
  field: string;
  message: string;
}

const VALIDATION_TARGETS: readonly ValidationTarget[] = [
  'params',
  'query',
  'body',
];

/**
 * Validates request params, query, and body against Zod schemas and forwards
 * structured 400 validation errors to the centralized error handler.
 */
export const validateRequest = (schemas: ValidationSchemas) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: ValidationErrorDetail[] = [];

    for (const target of VALIDATION_TARGETS) {
      const schema = schemas[target];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            target,
            field: issue.path.join('.') || target,
            message: issue.message,
          });
        }
        continue;
      }

      if (target === 'body') {
        req.body = result.data;
      } else if (target === 'query') {
        req.query = result.data as Request['query'];
      } else {
        req.params = result.data as Request['params'];
      }
    }

    if (errors.length > 0) {
      next(new AppError('Validation failed', 400, errors));
      return;
    }

    next();
  };
};
