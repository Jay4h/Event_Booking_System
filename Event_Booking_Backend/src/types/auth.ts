import type { UserRole } from "../models/User.js";

/** Who the token is for. Used when issuing a token. */
export interface TokenSubject {
  userId: string;
  role: UserRole;
}

/** Identity of the caller, taken from a verified access token. */
export interface AuthContext extends TokenSubject {
  /** The token's unique id (`jti`), used to revoke it on logout. */
  tokenId: string;
  /** When the token stops working on its own. */
  expiresAt: Date;
}

/** User fields that are safe to send to clients. Never includes the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
