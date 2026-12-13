import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";

const INTERNAL_ERROR = "Internal server error";

/** Shape of the error express.json() raises for an unparseable body. */
function isMalformedJsonError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { type?: unknown }).type === "entity.parse.failed";
}

/** Responds 404 for any route that no router handled. */
export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "Not found" });
}

/**
 * Turns thrown errors into JSON responses. Known HttpErrors keep their status and message;
 * anything unexpected becomes a generic 500 so internal details never reach the client.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (isMalformedJsonError(err)) {
    res.status(400).json({ error: "Malformed JSON body" });
    return;
  }

  console.error(err);
  res.status(500).json({ error: INTERNAL_ERROR });
}
