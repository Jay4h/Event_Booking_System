import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";
import { expect } from "vitest";
import type { createApp } from "../../src/app.js";

type App = ReturnType<typeof createApp>;
export type Role = "user" | "admin";

const TEST_PASSWORD = "Str0ng!Passw0rd";

/**
 * Inserts a user with the given role straight into the users collection
 * (public signup can never create an admin), then logs in through the real API.
 * Returns the bearer token the server issued.
 */
export async function loginAs(app: App, role: Role, email = `${role}@example.com`): Promise<string> {
  await mongoose.connection.db!.collection("users").insertOne({
    name: role === "admin" ? "Admin User" : "Regular User",
    email,
    passwordHash: await bcrypt.hash(TEST_PASSWORD, 4),
    role,
  });

  const res = await request(app).post("/api/auth/login").send({ email, password: TEST_PASSWORD });
  expect(res.status).toBe(200);
  return res.body.token as string;
}
