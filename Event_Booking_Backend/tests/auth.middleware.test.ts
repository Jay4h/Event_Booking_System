import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

const TEST_JWT_SECRET = "test-only-jwt-secret-not-for-production"; // matches vitest.config.ts
const SOME_USER_ID = "64b7f0c2a1b2c3d4e5f60718";

function base64UrlJson(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** A correctly signed token whose payload is then edited to claim admin, keeping the old signature. */
function tamperedAdminToken(): string {
  const genuine = jwt.sign({ role: "user" }, TEST_JWT_SECRET, { subject: SOME_USER_ID, expiresIn: "1h" });
  const [header, , signature] = genuine.split(".");
  const forgedPayload = base64UrlJson({ sub: SOME_USER_ID, role: "admin", exp: nowInSeconds() + 3600 });
  return `${header}.${forgedPayload}.${signature}`;
}

/** An unsigned token using the "none" algorithm. */
function unsignedToken(): string {
  const header = base64UrlJson({ alg: "none", typ: "JWT" });
  const payload = base64UrlJson({ sub: SOME_USER_ID, role: "user", exp: nowInSeconds() + 3600 });
  return `${header}.${payload}.`;
}

// GET /api/auth/me is the protected API used to exercise the auth middleware end to end.
describe("auth middleware on GET /api/auth/me", () => {
  async function expectRejected(headers: Record<string, string>) {
    const res = await request(createApp()).get("/api/auth/me").set(headers);

    expect(res.status).toBe(401);
    expect(typeof res.body.error).toBe("string");
    expect(res.body.user).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/); // never a bcrypt hash
  }

  it.each<{ case: string; headers: Record<string, string> }>([
    { case: "no Authorization header", headers: {} },
    { case: "a Bearer scheme with an empty token", headers: { Authorization: "Bearer " } },
  ])("rejects $case with 401", async ({ headers }) => {
    await expectRejected(headers);
  });

  it.each([
    { case: "a malformed token", token: () => "not-a-jwt" },
    {
      case: "a token signed with a different secret",
      token: () => jwt.sign({ role: "user" }, "some-other-secret", { subject: SOME_USER_ID, expiresIn: "1h" }),
    },
    { case: "a token whose payload was tampered to claim admin", token: tamperedAdminToken },
    { case: "an unsigned (alg: none) token", token: unsignedToken },
  ])("rejects $case with 401", async ({ token }) => {
    await expectRejected({ Authorization: `Bearer ${token()}` });
  });

  it.each([
    {
      case: "a valid token sent with a non-Bearer scheme",
      header: () => `Basic ${jwt.sign({ role: "user" }, TEST_JWT_SECRET, { subject: SOME_USER_ID, expiresIn: "1h" })}`,
    },
    {
      case: "a token signed with the right secret but a different algorithm (HS512)",
      header: () =>
        `Bearer ${jwt.sign({ role: "user" }, TEST_JWT_SECRET, { subject: SOME_USER_ID, expiresIn: "1h", algorithm: "HS512" })}`,
    },
    {
      case: "a correctly signed token with no subject",
      header: () => `Bearer ${jwt.sign({ role: "user" }, TEST_JWT_SECRET, { expiresIn: "1h", jwtid: "token-1" })}`,
    },
    {
      case: "a correctly signed token with an unknown role",
      header: () =>
        `Bearer ${jwt.sign({ role: "superuser" }, TEST_JWT_SECRET, { subject: SOME_USER_ID, expiresIn: "1h", jwtid: "token-1" })}`,
    },
  ])("rejects $case with 401", async ({ header }) => {
    await expectRejected({ Authorization: header() });
  });

  it("rejects an expired token with 401", async () => {
    const expired = jwt.sign(
      { sub: SOME_USER_ID, role: "user", iat: nowInSeconds() - 7200, exp: nowInSeconds() - 60 },
      TEST_JWT_SECRET,
    );

    await expectRejected({ Authorization: `Bearer ${expired}` });
  });

  describe("with a token from a real login", () => {
    const account = { name: "Asha Patel", email: "asha@example.com", password: "Str0ng!Passw0rd" };

    async function registerAndLogin(app: ReturnType<typeof createApp>) {
      const registered = await request(app).post("/api/auth/register").send(account);
      expect(registered.status).toBe(201);
      const loggedIn = await request(app)
        .post("/api/auth/login")
        .send({ email: account.email, password: account.password });
      expect(loggedIn.status).toBe(200);
      return { userId: registered.body.user.id as string, token: loggedIn.body.token as string };
    }

    it("lets a valid token through and returns the signed-in user without the password", async () => {
      const app = createApp();
      const { userId, token } = await registerAndLogin(app);

      const res = await request(app).get("/api/auth/me").set({ Authorization: `Bearer ${token}` });

      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({ id: userId, name: "Asha Patel", email: "asha@example.com", role: "user" });

      const responseText = JSON.stringify(res.body);
      expect(responseText).not.toContain(account.password);
      expect(responseText).not.toMatch(/password/i);
      expect(responseText).not.toMatch(/\$2[aby]\$/); // bcrypt hash prefix
    });

    it("rejects a validly signed token with 401 once its user no longer exists", async () => {
      const app = createApp();
      const { token } = await registerAndLogin(app);
      await mongoose.connection.db!.collection("users").deleteMany({});

      const res = await request(app).get("/api/auth/me").set({ Authorization: `Bearer ${token}` });

      expect(res.status).toBe(401);
      expect(typeof res.body.error).toBe("string");
      expect(res.body.user).toBeUndefined();
    });
  });
});
