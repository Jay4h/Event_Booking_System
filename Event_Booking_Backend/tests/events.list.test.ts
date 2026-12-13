import mongoose from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

const HOUR_MS = 60 * 60 * 1000;

function eventDoc(code: string, startsAt: Date) {
  return {
    code,
    name: `Event ${code}`,
    venue: "City Arena",
    category: "Music",
    startsAt,
    price: 250,
    seatsAvailable: 100,
  };
}

/** Inserted directly, so each test controls exactly which events exist. */
async function seedEvents() {
  const now = Date.now();
  await mongoose.connection.db!.collection("events").insertMany([
    eventDoc("FAR-2031", new Date("2031-01-10T18:00:00.000Z")),
    eventDoc("PAST-2020", new Date("2020-03-01T18:00:00.000Z")),
    eventDoc("SOON", new Date(now + HOUR_MS)),
    eventDoc("JUST-STARTED", new Date(now - HOUR_MS)),
    eventDoc("FAR-2030", new Date("2030-06-15T19:30:00.000Z")),
  ]);
}

describe("GET /api/events", () => {
  it("lists only upcoming events, soonest first, to a signed-in user", async () => {
    const app = createApp();
    await seedEvents();
    const userToken = await loginAs(app, "user");

    const res = await request(app).get("/api/events").set("Authorization", `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((event: { code: string }) => event.code)).toEqual(["SOON", "FAR-2030", "FAR-2031"]);

    // Each event uses the public shape, with the date as an ISO string.
    expect(res.body.events[1]).toEqual({
      id: expect.any(String),
      code: "FAR-2030",
      name: "Event FAR-2030",
      venue: "City Arena",
      category: "Music",
      startsAt: "2030-06-15T19:30:00.000Z",
      price: 250,
      seatsAvailable: 100,
      image: null,
    });
  });

  it("returns an empty list when there are no upcoming events", async () => {
    const app = createApp();
    await mongoose.connection.db!.collection("events").insertOne(eventDoc("PAST-2020", new Date("2020-03-01T18:00:00.000Z")));
    const userToken = await loginAs(app, "user");

    const res = await request(app).get("/api/events").set("Authorization", `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it("rejects a request with no token with 401", async () => {
    await seedEvents();

    const res = await request(createApp()).get("/api/events");

    expect(res.status).toBe(401);
    expect(res.body.events).toBeUndefined();
  });
});
