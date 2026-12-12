import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, ZodType } from 'zod';
import { AppError } from '../utils/AppError';

export type ValidationTarget = 'body' | 'query' | 'params';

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
const VALIDATION_ERROR_MESSAGE = 'Validation failed';
const BAD_REQUEST_STATUS = 400;

const formatZodIssues = (
  target: ValidationTarget,
  issues: ZodError['issues']
): ValidationErrorDetail[] =>
  issues.map((issue) => ({
    target,
    field: issue.path.join('.') || target,
    message: issue.message,
  }));

const assignValidatedTarget = (
  req: Request,
  target: ValidationTarget,
  data: unknown
): void => {
  switch (target) {
    case 'body':
      req.body = data;
      break;
    case 'query':
      req.query = data as Request['query'];
      break;
    case 'params':
      req.params = data as Request['params'];
      break;
  }
};

/**
 * Validates request params, query, and body against Zod schemas and forwards
 * structured 400 validation errors to the centralized error handler.
 */
export const validateRequest = (schemas: ValidationSchemas): RequestHandler => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: ValidationErrorDetail[] = [];

    for (const target of VALIDATION_TARGETS) {
      const schema = schemas[target];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        errors.push(...formatZodIssues(target, result.error.issues));
        continue;
      }

      assignValidatedTarget(req, target, result.data);
    }

    if (errors.length > 0) {
      next(new AppError(VALIDATION_ERROR_MESSAGE, BAD_REQUEST_STATUS, errors));
      return;
    }

    next();
  };
};
