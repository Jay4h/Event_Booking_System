// jsonwebtoken is CommonJS: use the default import only, since named runtime imports fail under Node ESM.
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "../errors/HttpError.js";
import { USER_ROLES, type UserRole } from "../models/User.js";
import type { AuthContext } from "../types/auth.js";

/** The only algorithm accepted. Pinning it rejects "none" and algorithm-confusion attacks. */
const JWT_ALGORITHM = "HS256" as const;

export const TOKEN_ERRORS = {
  expired: "Token has expired",
  invalid: "Invalid token",
} as const;

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

/** Issues a signed access token identifying the user and their role. */
export function signAccessToken({ userId, role }: AuthContext): string {
  return jwt.sign({ role }, env.jwtSecret, {
    algorithm: JWT_ALGORITHM,
    subject: userId,
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  });
}

/**
 * Verifies signature, algorithm, expiry and claim shape.
 * @throws HttpError 401 for any token that is not a valid, unexpired access token.
 */
export function verifyAccessToken(token: string): AuthContext {
  let payload: string | JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: [JWT_ALGORITHM] });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw HttpError.unauthorized(TOKEN_ERRORS.expired);
    }
    throw HttpError.unauthorized(TOKEN_ERRORS.invalid);
  }

  if (typeof payload !== "object" || typeof payload.sub !== "string" || payload.sub === "" || !isUserRole(payload.role)) {
    throw HttpError.unauthorized(TOKEN_ERRORS.invalid);
  }

  return { userId: payload.sub, role: payload.role };
}
