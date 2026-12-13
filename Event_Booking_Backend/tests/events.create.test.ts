import mongoose from "mongoose";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

/** A valid event well in the future, with hand-written literal values. */
const validEvent = {
  code: "ROCK-2030-01",
  name: "Rock Night",
  venue: "City Arena",
  category: "Music",
  startsAt: "2030-06-15T19:30:00.000Z",
  price: 499,
  seatsAvailable: 200,
};

describe("POST /api/events", () => {
  it("lets an admin add an event, stored once in the events collection", async () => {
    const app = createApp();
    const adminToken = await loginAs(app, "admin");

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body.event).toEqual({ id: expect.any(String), ...validEvent, image: null });

    const events = await mongoose.connection.db!.collection("events").find().toArray();
    expect(events).toHaveLength(1);
    const [stored] = events;
    expect(stored._id.toString()).toBe(res.body.event.id);
    expect(stored).toMatchObject({
      code: "ROCK-2030-01",
      name: "Rock Night",
      venue: "City Arena",
      category: "Music",
      price: 499,
      seatsAvailable: 200,
    });
    // Stored as a real date, so date-range search and "upcoming" filtering work in the database.
    expect(stored.startsAt).toBeInstanceOf(Date);
    expect((stored.startsAt as Date).toISOString()).toBe("2030-06-15T19:30:00.000Z");
  });

  async function eventCount(): Promise<number> {
    return mongoose.connection.db!.collection("events").countDocuments();
  }

  it("rejects a regular user with 403 and stores nothing", async () => {
    const app = createApp();
    const userToken = await loginAs(app, "user");

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEvent);

    expect(res.status).toBe(403);
    expect(typeof res.body.error).toBe("string");
    expect(res.body.event).toBeUndefined();
    expect(await eventCount()).toBe(0);
  });

  function without<K extends keyof typeof validEvent>(field: K) {
    const { [field]: _removed, ...rest } = validEvent;
    return rest;
  }

  it.each([
    { case: "a missing code", body: without("code") },
    { case: "a blank code", body: { ...validEvent, code: "   " } },
    { case: "a missing name", body: without("name") },
    { case: "a blank venue", body: { ...validEvent, venue: "" } },
    { case: "a missing category", body: without("category") },
    { case: "a missing start date", body: without("startsAt") },
    { case: "an unparseable start date", body: { ...validEvent, startsAt: "not-a-date" } },
    { case: "a missing price", body: without("price") },
    { case: "a negative price", body: { ...validEvent, price: -1 } },
    { case: "a price sent as text", body: { ...validEvent, price: "499" } },
    { case: "missing seats", body: without("seatsAvailable") },
    { case: "negative seats", body: { ...validEvent, seatsAvailable: -5 } },
    { case: "fractional seats", body: { ...validEvent, seatsAvailable: 10.5 } },
    { case: "seats sent as text", body: { ...validEvent, seatsAvailable: "200" } },
    { case: "an empty body", body: {} },
  ])("rejects $case with 400 and stores nothing", async ({ body }) => {
    const app = createApp();
    const adminToken = await loginAs(app, "admin");

    const res = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(body);

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe("string");
    expect(res.body.event).toBeUndefined();
    expect(await eventCount()).toBe(0);
  });

  it.each([
    { case: "a date years in the past", startsAt: () => "2020-01-01T10:00:00.000Z" },
    { case: "a date one minute ago", startsAt: () => new Date(Date.now() - 60_000).toISOString() },
  ])("rejects $case with 400 and stores nothing", async ({ startsAt }) => {
    const app = createApp();
    const adminToken = await loginAs(app, "admin");

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, startsAt: startsAt() });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/past|future/i); // says why the date was refused
    expect(await eventCount()).toBe(0);
  });

  it("accepts a date a few minutes from now", async () => {
    const app = createApp();
    const adminToken = await loginAs(app, "admin");
    const soon = new Date(Date.now() + 5 * 60_000).toISOString();

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, startsAt: soon });

    expect(res.status).toBe(201);
    expect(res.body.event.startsAt).toBe(soon);
  });

  describe("unique event code", () => {
    it.each([
      { case: "the identical code", secondCode: "ROCK-2030-01" },
      { case: "the same code in different letter case", secondCode: "rock-2030-01" },
      { case: "the same code with surrounding spaces", secondCode: "  ROCK-2030-01  " },
    ])("rejects a second event with $case with 409 and keeps the original", async ({ secondCode }) => {
      const app = createApp();
      const adminToken = await loginAs(app, "admin");
      const first = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(validEvent);
      expect(first.status).toBe(201);

      const res = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ ...validEvent, code: secondCode, name: "Another Event" });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/code/i); // a clear error that names the problem
      expect(res.body.event).toBeUndefined();

      const events = await mongoose.connection.db!.collection("events").find().toArray();
      expect(events).toHaveLength(1);
      expect(events[0].name).toBe("Rock Night");
    });

    it("creates only one event when two requests with the same code arrive at the same time", async () => {
      const app = createApp();
      const adminToken = await loginAs(app, "admin");

      const responses = await Promise.all([
        request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(validEvent),
        request(app)
          .post("/api/events")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ ...validEvent, name: "Racing Duplicate" }),
      ]);

      expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
      expect(await eventCount()).toBe(1);
    });
  });

  it("rejects a request with no token with 401 and stores nothing", async () => {
    const res = await request(createApp()).post("/api/events").send(validEvent);

    expect(res.status).toBe(401);
    expect(typeof res.body.error).toBe("string");
    expect(res.body.event).toBeUndefined();
    expect(await eventCount()).toBe(0);
  });

  it("stores an event image (URL or data URL) when provided and rejects invalid image values", async () => {
    const app = createApp();
    const adminToken = await loginAs(app, "admin");
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    const okRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, image: dataUrl });
    expect(okRes.status).toBe(201);
    expect(okRes.body.event.image).toBe(dataUrl);

    const stored = await mongoose.connection.db!.collection("events").findOne({ code: validEvent.code });
    expect(stored?.image).toBe(dataUrl);

    const badRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, code: "BAD-IMG", image: "not-a-valid-image" });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toMatch(/image/i);
  });
});
