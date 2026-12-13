import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";
import { isTokenRevoked } from "../services/session.service.js";
import { verifyAccessToken } from "../services/token.service.js";

const BEARER_PATTERN = /^Bearer\s+(\S+)\s*$/i;
const MISSING_TOKEN_ERROR = "Authentication required";
const REVOKED_TOKEN_ERROR = "This session has been logged out. Log in again.";

/** Reads the token from an "Authorization: Bearer <token>" header, or returns null. */
function extractBearerToken(header: string | undefined): string | null {
  const match = header ? BEARER_PATTERN.exec(header) : null;
  return match ? match[1] : null;
}

/**
 * Allows the request through only with a valid, unexpired, not-logged-out access token,
 * and exposes the caller's identity as req.auth. Otherwise responds 401.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw HttpError.unauthorized(MISSING_TOKEN_ERROR);
  }

  const auth = verifyAccessToken(token);
  if (await isTokenRevoked(auth.tokenId)) {
    throw HttpError.unauthorized(REVOKED_TOKEN_ERROR);
  }

  req.auth = auth;
  next();
}
