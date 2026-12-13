import bcrypt from "bcryptjs";
import { isValidObjectId } from "mongoose";
import { HttpError } from "../errors/HttpError.js";
import { User, type UserDocument } from "../models/User.js";
import type { PublicUser } from "../types/auth.js";
import type { LoginInput, RegisterInput } from "../validators/auth.validator.js";
import { signAccessToken } from "./token.service.js";

const SALT_ROUNDS = 10;
const MONGO_DUPLICATE_KEY = 11000;

export const AUTH_ERRORS = {
  duplicateEmail: "An account with this email already exists",
  invalidCredentials: "Invalid email or password",
  accountNotFound: "Account no longer exists",
} as const;

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === MONGO_DUPLICATE_KEY;
}

/** Maps a stored user to the fields that are safe to return to clients. */
export function toPublicUser(user: UserDocument): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/**
 * Creates a regular user. The role is always the schema default ("user");
 * public signup can never set it.
 * @throws HttpError 409 when the email is already registered.
 */
export async function registerUser({ name, email, password }: RegisterInput): Promise<PublicUser> {
  if (await User.exists({ email })) {
    throw HttpError.conflict(AUTH_ERRORS.duplicateEmail);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  try {
    const user = await User.create({ name, email, passwordHash });
    return toPublicUser(user);
  } catch (err) {
    // The unique index catches a concurrent signup that passed the check above.
    if (isDuplicateKeyError(err)) {
      throw HttpError.conflict(AUTH_ERRORS.duplicateEmail);
    }
    throw err;
  }
}

/**
 * Checks credentials and issues an access token.
 * Unknown email, wrong password and malformed input all produce the same 401,
 * so callers cannot discover which emails are registered.
 */
export async function loginUser(credentials: LoginInput | null): Promise<{ token: string; user: PublicUser }> {
  const user = credentials ? await User.findOne({ email: credentials.email }) : null;

  if (!credentials || !user || !(await bcrypt.compare(credentials.password, user.passwordHash))) {
    throw HttpError.unauthorized(AUTH_ERRORS.invalidCredentials);
  }

  const token = signAccessToken({ userId: user.id, role: user.role });
  return { token, user: toPublicUser(user) };
}

/**
 * Loads the user a verified token belongs to.
 * @throws HttpError 401 when the account has been deleted since the token was issued.
 */
export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = isValidObjectId(userId) ? await User.findById(userId) : null;
  if (!user) {
    throw HttpError.unauthorized(AUTH_ERRORS.accountNotFound);
  }
  return toPublicUser(user);
}
