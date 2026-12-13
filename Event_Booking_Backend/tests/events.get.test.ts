import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

describe("GET /api/events/:id", () => {
  let app: ReturnType<typeof createApp>;
  let upcomingId: string;
  let pastId: string;

  beforeEach(async () => {
    app = createApp();
    [upcomingId, pastId] = await insertEvents([
      eventDoc({ code: "ROCK-NIGHT", name: "Rock Night", venue: "City Arena", category: "Music", startsAt: new Date("2030-06-15T19:30:00.000Z"), price: 499, seatsAvailable: 120 }),
      eventDoc({ code: "OLD-JAZZ", name: "Old Jazz", venue: "Blue Note Hall", category: "Music", startsAt: new Date("2020-01-01T20:00:00.000Z"), price: 300 }),
    ]);
  });

  it.each<{ role: "user" | "admin" }>([{ role: "user" }, { role: "admin" }])(
    "returns the event in the public shape to a signed-in $role",
    async ({ role }) => {
      const token = await loginAs(app, role);

      const res = await request(app).get(`/api/events/${upcomingId}`).set(bearer(token));

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        event: {
          id: upcomingId,
          code: "ROCK-NIGHT",
          name: "Rock Night",
          venue: "City Arena",
          category: "Music",
          startsAt: "2030-06-15T19:30:00.000Z",
          price: 499,
          seatsAvailable: 120,
          image: null,
        },
      });
    },
  );

  it("returns a past event too", async () => {
    const token = await loginAs(app, "user");

    const res = await request(app).get(`/api/events/${pastId}`).set(bearer(token));

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ id: pastId, code: "OLD-JAZZ", startsAt: "2020-01-01T20:00:00.000Z" });
  });

  it.each([
    { case: "an id that does not exist", id: "64b7f0c2a1b2c3d4e5f60718" },
    { case: "a malformed id", id: "not-an-id" },
  ])("returns 404 for $case", async ({ id }) => {
    const token = await loginAs(app, "user");

    const res = await request(app).get(`/api/events/${id}`).set(bearer(token));

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Event not found");
    expect(res.body.event).toBeUndefined();
  });

  it("rejects a request with no token with 401", async () => {
    const res = await request(app).get(`/api/events/${upcomingId}`);

    expect(res.status).toBe(401);
    expect(res.body.event).toBeUndefined();
  });

  it("still routes /search to the search endpoint rather than treating it as an id", async () => {
    const token = await loginAs(app, "user");

    const res = await request(app).get("/api/events/search").set(bearer(token));

    expect(res.status).toBe(200);
    expect(res.body.event).toBeUndefined();
    expect(res.body.events.map((event: { code: string }) => event.code)).toEqual(["ROCK-NIGHT"]);
  });
});
