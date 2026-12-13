import type { AuthContext } from "./auth.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by the requireAuth middleware once the access token is verified. */
      auth?: AuthContext;
    }
  }
}

export {};
