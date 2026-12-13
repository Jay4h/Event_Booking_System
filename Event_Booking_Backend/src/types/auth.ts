import type { UserRole } from "../models/User.js";

/** Identity of the caller, taken from a verified access token. */
export interface AuthContext {
  userId: string;
  role: UserRole;
}

/** User fields that are safe to send to clients. Never includes the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
