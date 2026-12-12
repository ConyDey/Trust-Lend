import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { createLogger } from "./logger";

const log = createLogger("common");

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, "NOT_FOUND", `${req.method} ${req.path} not found`));
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const correlationId = String(res.locals.correlationId ?? "unknown");
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong";

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
  } else if (err instanceof ZodError) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = err.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
  } else if (typeof err === "object" && err !== null && (err as { type?: string }).type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Request body is not valid JSON";
  } else {
    log.error("unhandled error", { correlationId, error: String((err as Error)?.stack ?? err) });
  }

  res.status(status).json({ error: { code, message, correlationId } });
}