import { NextFunction, Request, Response } from "express";
import { ZodType } from "zod";

export interface RequestSchemas {
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
}

/**
 * Validates params, query, and body with Zod schemas and stores parsed outputs on req.validated
 * without reassigning Express 5's read-only req.query property.
 */
export function validate(schemas: RequestSchemas) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const validated = { ...(req.validated ?? {}) };

      if (schemas.params) {
        validated.params = await schemas.params.parseAsync(req.params);
      }

      if (schemas.query) {
        validated.query = await schemas.query.parseAsync(req.query);
      }

      if (schemas.body) {
        const parsedBody = await schemas.body.parseAsync(req.body ?? {});
        validated.body = parsedBody;
        if (parsedBody && typeof parsedBody === "object") {
          req.body = parsedBody;
        }
      }

      req.validated = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
}
