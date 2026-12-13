import jwt, { type JwtPayload } from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

const TEST_JWT_SECRET = "test-only-jwt-secret-not-for-production"; // matches vitest.config.ts
const account = { name: "Asha Patel", email: "asha@example.com", password: "Str0ng!Passw0rd" };

describe("POST /api/auth/login", () => {
  let app: ReturnType<typeof createApp>;
  let registeredUserId: string;

  beforeEach(async () => {
    app = createApp();
    const registered = await request(app).post("/api/auth/register").send(account);
    expect(registered.status).toBe(201);
    registeredUserId = registered.body.user.id;
  });

  it("returns a signed JWT with an expiry for valid credentials and never returns the password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: account.email, password: account.password });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");

    // Signed with the server secret: verification fails if the token is unsigned or forged.
    const payload = jwt.verify(res.body.token, TEST_JWT_SECRET) as JwtPayload;
    expect(payload.sub).toBe(registeredUserId);
    expect(payload.role).toBe("user");

    // Has an expiry in the future.
    const nowInSeconds = Math.floor(Date.now() / 1000);
    expect(typeof payload.exp).toBe("number");
    expect(payload.exp!).toBeGreaterThan(nowInSeconds);

    expect(res.body.user).toMatchObject({ id: registeredUserId, email: account.email, role: "user" });

    // Neither the password nor its hash appears anywhere in the response.
    const responseText = JSON.stringify(res.body);
    expect(responseText).not.toContain(account.password);
    expect(responseText).not.toMatch(/password/i);
    expect(responseText).not.toMatch(/\$2[aby]\$/); // bcrypt hash prefix
  });

  it("returns the same 401 error for a wrong password and an unknown email, with no token", async () => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: account.email, password: "Wr0ng!Passw0rd" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: account.password });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(typeof res.body.error).toBe("string");
      expect(res.body.token).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain(account.password);
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/); // bcrypt hash prefix
    }

    // Identical bodies, so a caller cannot tell which emails are registered.
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it.each([
    { case: "an empty body", body: {} },
    { case: "a missing password", body: { email: account.email } },
    { case: "a missing email", body: { password: account.password } },
    { case: "a non-string email", body: { email: 12345, password: account.password } },
    { case: "a non-string password", body: { email: account.email, password: ["Str0ng!Passw0rd"] } },
  ])("returns the same 401 as wrong credentials for $case, with no token", async ({ body }) => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: account.email, password: "Wr0ng!Passw0rd" });

    const res = await request(app).post("/api/auth/login").send(body);

    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
    expect(res.body).toEqual(wrongPassword.body);
  });
});
