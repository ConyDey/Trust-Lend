import {
  correlationMiddleware,
  errorHandler,
  notFoundHandler,
} from "@trustlend/common";
import express from "express";

export function createApp() {
  const app = express();

  // Track each incoming request.
  app.use(correlationMiddleware);

  // Check whether the SIM service is running.
  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "sim",
    });
  });

  // Handle requests to unknown URLs.
  app.use(notFoundHandler);

  // Handle errors using TrustLend's standard format.
  app.use(errorHandler);

  return app;
}