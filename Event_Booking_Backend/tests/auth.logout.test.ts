import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { bearer, eventDoc, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

const TEST_JWT_SECRET = "test-only-jwt-secret-not-for-production"; // matches vitest.config.ts
const account = { name: "Asha Patel", email: "asha@example.com", password: "Str0ng!Passw0rd" };

describe("POST /api/auth/logout", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    app = createApp();
    await request(app).post("/api/auth/register").send(account).expect(201);
  });

  async function login(): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email: account.email, password: account.password });
    expect(res.status).toBe(200);
    return res.body.token as string;
  }

  function logout(token: string) {
    return request(app).post("/api/auth/logout").set(bearer(token));
  }

  it("revokes the token, so it no longer opens protected routes", async () => {
    const token = await login();
    await request(app).get("/api/auth/me").set(bearer(token)).expect(200);

    const res = await logout(token);

    expect(res.status).toBe(204);
    const afterLogout = await request(app).get("/api/auth/me").set(bearer(token));
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error).toMatch(/logged out/i);
  });

  it("rejects a revoked token on every protected API, not just /me", async () => {
    const [eventId] = await insertEvents([eventDoc({ code: "ROCK-2030-01" })]);
    const token = await login();
    await logout(token).expect(204);

    const responses = await Promise.all([
      request(app).get("/api/events").set(bearer(token)),
      request(app).get("/api/events/search").set(bearer(token)),
      request(app).get("/api/bookings/me").set(bearer(token)),
      request(app).post(`/api/events/${eventId}/book`).set(bearer(token)).send({ tickets: 1 }),
    ]);

    expect(responses.map((res) => res.status)).toEqual([401, 401, 401, 401]);
    // The revoked token could not book anything.
    expect(await mongoose.connection.db!.collection("bookings").countDocuments()).toBe(0);
  });

  it("logs out only this session: the user's other sessions keep working", async () => {
    const laptop = await login();
    const phone = await login();

    await logout(laptop).expect(204);

    await request(app).get("/api/auth/me").set(bearer(laptop)).expect(401);
    await request(app).get("/api/auth/me").set(bearer(phone)).expect(200);
  });

  it("issues a different token on every login, even within the same second", async () => {
    const tokens = await Promise.all([login(), login(), login()]);

    expect(new Set(tokens).size).toBe(3);
    const ids = tokens.map((token) => (jwt.decode(token) as { jti?: string }).jti);
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });

  it("keeps the revocation record only until the token would have expired anyway", async () => {
    const token = await login();
    const { jti, exp } = jwt.decode(token) as { jti: string; exp: number };

    await logout(token).expect(204);

    const records = await mongoose.connection.db!.collection("revokedtokens").find().toArray();
    expect(records).toHaveLength(1);
    expect(records[0].jti).toBe(jti);
    expect((records[0].expiresAt as Date).getTime()).toBe(exp * 1000);

    // MongoDB deletes each record automatically when expiresAt passes (TTL index).
    const indexes = await mongoose.connection.db!.collection("revokedtokens").indexes();
    expect(indexes.some((index) => index.key.expiresAt === 1 && index.expireAfterSeconds === 0)).toBe(true);
  });

  it("rejects a second logout with the same token, since it is already revoked", async () => {
    const token = await login();
    await logout(token).expect(204);

    const res = await logout(token);

    expect(res.status).toBe(401);
  });

  it("stores the revocation once when the same token logs out twice at the same moment", async () => {
    const token = await login();

    const responses = await Promise.all([logout(token), logout(token)]);

    // Either both pass the check before revocation (both 204) or one sees it already revoked (401).
    expect(responses.every((res) => res.status === 204 || res.status === 401)).toBe(true);
    expect(responses.some((res) => res.status === 204)).toBe(true);
    expect(await mongoose.connection.db!.collection("revokedtokens").countDocuments()).toBe(1);
    await request(app).get("/api/auth/me").set(bearer(token)).expect(401);
  });

  it("rejects a token without an id, since it could never be revoked", async () => {
    const user = await mongoose.connection.db!.collection("users").findOne({ email: account.email });
    const noId = jwt.sign({ role: "user" }, TEST_JWT_SECRET, { subject: user!._id.toString(), expiresIn: "1h" });

    const res = await request(app).get("/api/auth/me").set(bearer(noId));

    expect(res.status).toBe(401);
  });

  it.each([
    { case: "no token", headers: {} as Record<string, string> },
    { case: "an invalid token", headers: { Authorization: "Bearer not-a-jwt" } },
  ])("rejects a logout with $case with 401", async ({ headers }) => {
    const res = await request(app).post("/api/auth/logout").set(headers);

    expect(res.status).toBe(401);
    expect(await mongoose.connection.db!.collection("revokedtokens").countDocuments()).toBe(0);
  });
});
