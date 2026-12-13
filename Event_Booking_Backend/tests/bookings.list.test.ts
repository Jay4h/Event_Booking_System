import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

describe("GET /api/bookings/me", () => {
  let app: ReturnType<typeof createApp>;
  let rockId: string;
  let jazzId: string;

  beforeEach(async () => {
    app = createApp();
    [rockId, jazzId] = await insertEvents([
      eventDoc({ code: "ROCK-2030-01", name: "Rock Night", venue: "City Arena", category: "Concert", price: 499, startsAt: new Date("2030-06-15T19:30:00.000Z") }),
      eventDoc({ code: "JAZZ-2030-02", name: "Jazz Evening", venue: "Blue Note Hall", category: "Concert", price: 899, startsAt: new Date("2030-07-01T20:00:00.000Z") }),
    ]);
  });

  async function book(token: string, eventId: string, tickets: number) {
    const res = await request(app).post(`/api/events/${eventId}/book`).set(bearer(token)).send({ tickets });
    expect(res.status).toBe(201);
    return res.body.booking as { id: string };
  }

  it("lists only the caller's own bookings, newest first", async () => {
    const asha = await loginAs(app, "user", "asha@example.com");
    const ravi = await loginAs(app, "user", "ravi@example.com");
    const first = await book(asha, rockId, 2);
    await book(ravi, rockId, 5);
    const second = await book(asha, jazzId, 1);

    const res = await request(app).get("/api/bookings/me").set(bearer(asha));

    expect(res.status).toBe(200);
    expect(res.body.bookings.map((booking: { id: string }) => booking.id)).toEqual([second.id, first.id]);
    expect(res.body.bookings[1]).toEqual({
      id: first.id,
      userId: expect.any(String),
      tickets: 2,
      unitPrice: 499,
      totalPrice: 998,
      status: "confirmed",
      bookedAt: expect.any(String),
      cancelledAt: null,
      event: {
        id: rockId,
        code: "ROCK-2030-01",
        name: "Rock Night",
        venue: "City Arena",
        category: "Concert",
        startsAt: "2030-06-15T19:30:00.000Z",
        image: null,
      },
    });
  });

  it("includes cancelled bookings with their status", async () => {
    const asha = await loginAs(app, "user", "asha@example.com");
    const booking = await book(asha, rockId, 2);
    await request(app).post(`/api/bookings/${booking.id}/cancel`).set(bearer(asha)).expect(200);

    const res = await request(app).get("/api/bookings/me").set(bearer(asha));

    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0]).toMatchObject({ id: booking.id, status: "cancelled", cancelledAt: expect.any(String) });
  });

  it("keeps showing a booking's event details after the event is deleted", async () => {
    const asha = await loginAs(app, "user", "asha@example.com");
    const admin = await loginAs(app, "admin");
    await book(asha, rockId, 2);
    await request(app).delete(`/api/events/${rockId}`).set(bearer(admin)).expect(204);

    const res = await request(app).get("/api/bookings/me").set(bearer(asha));

    expect(res.status).toBe(200);
    expect(res.body.bookings[0].event).toMatchObject({ name: "Rock Night", venue: "City Arena" });
  });

  it("returns an empty list for a user with no bookings", async () => {
    const asha = await loginAs(app, "user", "asha@example.com");

    const res = await request(app).get("/api/bookings/me").set(bearer(asha));

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });

  it("rejects a request with no token with 401", async () => {
    const res = await request(app).get("/api/bookings/me");

    expect(res.status).toBe(401);
    expect(res.body.bookings).toBeUndefined();
  });
});
