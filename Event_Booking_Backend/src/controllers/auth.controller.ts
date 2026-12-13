import type { Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";
import { getCurrentUser, loginUser, registerUser } from "../services/auth.service.js";
import { revokeToken } from "../services/session.service.js";
import { parseLoginInput, parseRegisterInput } from "../validators/auth.validator.js";

export async function register(req: Request, res: Response) {
  const user = await registerUser(parseRegisterInput(req.body));
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const result = await loginUser(parseLoginInput(req.body));
  res.status(200).json(result);
}

/** Requires requireAuth earlier in the chain. */
export async function me(req: Request, res: Response) {
  if (!req.auth) {
    // Only reachable if the route is mounted without requireAuth.
    throw HttpError.unauthorized("Authentication required");
  }
  const user = await getCurrentUser(req.auth.userId);
  res.status(200).json({ user });
}

/** POST /api/auth/logout: revokes the caller's token (this session only). Requires requireAuth. */
export async function logout(req: Request, res: Response) {
  if (!req.auth) {
    throw HttpError.unauthorized("Authentication required");
  }
  await revokeToken(req.auth);
  res.status(204).end();
}
