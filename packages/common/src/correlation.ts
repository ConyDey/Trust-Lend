import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export function correlationMiddleware(req: Request, res: Response, next: NextFunction) {
  const incoming = req.header("x-correlation-id");
  const id = incoming && incoming.length <= 100 ? incoming : randomUUID();
  res.locals.correlationId = id;
  res.setHeader("X-Correlation-Id", id);
  next();
}