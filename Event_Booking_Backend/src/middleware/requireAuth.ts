import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";
import { verifyAccessToken } from "../services/token.service.js";

const BEARER_PATTERN = /^Bearer\s+(\S+)\s*$/i;
const MISSING_TOKEN_ERROR = "Authentication required";

/** Reads the token from an "Authorization: Bearer <token>" header, or returns null. */
function extractBearerToken(header: string | undefined): string | null {
  const match = header ? BEARER_PATTERN.exec(header) : null;
  return match ? match[1] : null;
}

/**
 * Allows the request through only with a valid, unexpired access token,
 * and exposes the caller's identity as req.auth. Otherwise responds 401.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw HttpError.unauthorized(MISSING_TOKEN_ERROR);
  }

  req.auth = verifyAccessToken(token);
  next();
}
