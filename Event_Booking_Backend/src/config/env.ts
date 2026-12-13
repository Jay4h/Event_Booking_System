/**
 * Central access to environment configuration.
 * Values are read lazily so tests can provide them through vitest.config.ts.
 */

const DEFAULT_PORT = 5000;
const DEFAULT_FRONTEND_ORIGIN = "http://localhost:5173";
const DEFAULT_JWT_EXPIRES_IN = "1h";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

export const env = {
  get port(): number {
    return Number(process.env.PORT) || DEFAULT_PORT;
  },
  get frontendOrigin(): string {
    return process.env.FRONTEND_ORIGIN || DEFAULT_FRONTEND_ORIGIN;
  },
  get allowedOrigins(): string[] {
    const raw = process.env.FRONTEND_ORIGIN || DEFAULT_FRONTEND_ORIGIN;
    return raw
      .split(",")
      .map((origin) => origin.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, ""))
      .filter(Boolean);
  },
  get mongoUri(): string | undefined {
    return process.env.MONGODB_URI || undefined;
  },
  get jwtSecret(): string {
    return required("JWT_SECRET");
  },
  get jwtExpiresIn(): string {
    return process.env.JWT_EXPIRES_IN || DEFAULT_JWT_EXPIRES_IN;
  },
};
