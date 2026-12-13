import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

describe("POST /api/auth/register", () => {
  it("creates one user with a hashed password and never returns the password", async () => {
    const plainPassword = "Str0ng!Passw0rd";

    const res = await request(createApp()).post("/api/auth/register").send({
      name: "Asha Patel",
      email: "asha@example.com",
      password: plainPassword,
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: "Asha Patel", email: "asha@example.com" });

    // Response must not leak the password or its hash in any form.
    const responseText = JSON.stringify(res.body);
    expect(responseText).not.toContain(plainPassword);
    expect(responseText).not.toMatch(/password/i);

    // Exactly one user is stored in the Users collection.
    const users = await mongoose.connection.db!.collection("users").find().toArray();
    expect(users).toHaveLength(1);

    // The stored password is a bcrypt hash of the submitted password, never the plain text.
    const [stored] = users;
    expect(JSON.stringify(stored)).not.toContain(plainPassword);
    expect(typeof stored.passwordHash).toBe("string");
    expect(await bcrypt.compare(plainPassword, stored.passwordHash)).toBe(true);
  });

  const validBody = { name: "Asha Patel", email: "asha@example.com", password: "Str0ng!Passw0rd" };

  it.each([
    { case: "missing name", body: { email: validBody.email, password: validBody.password } },
    { case: "blank name", body: { ...validBody, name: "   " } },
    { case: "missing email", body: { name: validBody.name, password: validBody.password } },
    { case: "malformed email", body: { ...validBody, email: "asha-at-example.com" } },
    { case: "missing password", body: { name: validBody.name, email: validBody.email } },
    { case: "password shorter than 8 characters", body: { ...validBody, password: "Sh0rt!" } },
    { case: "non-string password", body: { ...validBody, password: 12345678 } },
    { case: "empty body", body: {} },
  ])("rejects $case with 400 and creates no user", async ({ body }) => {
    const res = await request(createApp()).post("/api/auth/register").send(body);

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe("string");

    const userCount = await mongoose.connection.db!.collection("users").countDocuments();
    expect(userCount).toBe(0);
  });

  it.each([
    { case: "the identical email", secondEmail: "asha@example.com" },
    { case: "the same email in different letter case", secondEmail: "Asha@Example.COM" },
  ])("rejects a second registration with $case with 409 and keeps one user", async ({ secondEmail }) => {
    const app = createApp();
    const first = await request(app).post("/api/auth/register").send(validBody);
    expect(first.status).toBe(201);

    const second = await request(app)
      .post("/api/auth/register")
      .send({ name: "Another Person", email: secondEmail, password: "An0ther!Passw0rd" });

    expect(second.status).toBe(409);
    expect(typeof second.body.error).toBe("string");

    const users = await mongoose.connection.db!.collection("users").find().toArray();
    expect(users).toHaveLength(1);
    expect(users[0].name).toBe("Asha Patel");
  });

  it("creates only one user when two signups for the same email arrive at the same time", async () => {
    const app = createApp();

    const responses = await Promise.all([
      request(app).post("/api/auth/register").send(validBody),
      request(app).post("/api/auth/register").send({ ...validBody, name: "Racing Duplicate" }),
    ]);

    expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
    const userCount = await mongoose.connection.db!.collection("users").countDocuments();
    expect(userCount).toBe(1);
  });

  it("never exposes the password or a hash in signup error responses", async () => {
    const app = createApp();
    await request(app).post("/api/auth/register").send(validBody);

    const invalid = await request(app).post("/api/auth/register").send({ ...validBody, password: "Sh0rt!" });
    const duplicate = await request(app).post("/api/auth/register").send(validBody);

    expect(invalid.status).toBe(400);
    expect(duplicate.status).toBe(409);
    for (const res of [invalid, duplicate]) {
      const responseText = JSON.stringify(res.body);
      expect(responseText).not.toContain(validBody.password);
      expect(responseText).not.toContain("Sh0rt!");
      expect(responseText).not.toMatch(/\$2[aby]\$/); // bcrypt hash prefix
      expect(responseText).not.toMatch(/passwordHash/i);
    }
  });

  it.each([
    { case: 'role: "admin"', extra: { role: "admin" } },
    { case: "isAdmin: true", extra: { isAdmin: true } },
  ])("ignores $case and creates a regular user", async ({ extra }) => {
    const res = await request(createApp())
      .post("/api/auth/register")
      .send({ ...validBody, ...extra });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("user");

    const users = await mongoose.connection.db!.collection("users").find().toArray();
    expect(users).toHaveLength(1);
    expect(users[0].role).toBe("user");
    expect(users[0].isAdmin).toBeUndefined();
  });
});
