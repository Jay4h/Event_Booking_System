import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";

const ADMIN_ONLY_ERROR = "Only admins can perform this action";

/**
 * Allows the request through only for admins. Must run after requireAuth,
 * which verifies the token and sets req.auth.
 * The role comes from the server-signed token, so it cannot be forged by the client.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    // Only reachable if requireAuth was left out of the chain.
    throw HttpError.unauthorized("Authentication required");
  }
  if (req.auth.role !== "admin") {
    throw HttpError.forbidden(ADMIN_ONLY_ERROR);
  }
  next();
}
