import { HttpError } from "../errors/HttpError.js";

export const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

type UnknownFields<T> = Partial<Record<keyof T, unknown>>;

function asObject(body: unknown): Record<string, unknown> {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

/**
 * Validates and normalizes a signup request.
 * Only name, email and password are read, so privileged fields such as role are ignored.
 * @throws HttpError 400 when a field is missing or invalid.
 */
export function parseRegisterInput(body: unknown): RegisterInput {
  const { name, email, password } = asObject(body) as UnknownFields<RegisterInput>;

  if (typeof name !== "string" || name.trim() === "") {
    throw HttpError.badRequest("Name is required");
  }
  if (typeof email !== "string" || !EMAIL_PATTERN.test(email)) {
    throw HttpError.badRequest("A valid email is required");
  }
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw HttpError.badRequest(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  return { name: name.trim(), email: email.toLowerCase(), password };
}

/**
 * Reads login credentials. Returns null when they are missing or not strings,
 * so the caller can answer with the same error as wrong credentials.
 */
export function parseLoginInput(body: unknown): LoginInput | null {
  const { email, password } = asObject(body) as UnknownFields<LoginInput>;

  if (typeof email !== "string" || typeof password !== "string") {
    return null;
  }
  return { email: email.trim().toLowerCase(), password };
}
