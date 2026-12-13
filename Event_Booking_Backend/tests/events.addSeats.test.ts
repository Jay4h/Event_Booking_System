import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, findEvent, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

describe("POST /api/events/:id/add-seats", () => {
  let app: ReturnType<typeof createApp>;
  let eventId: string;

  beforeEach(async () => {
    app = createApp();
    [eventId] = await insertEvents([eventDoc({ code: "ROCK-2030-01", name: "Rock Night", seatsAvailable: 10 })]);
  });

  async function seatsLeft(): Promise<number> {
    return (await findEvent(eventId))!.seatsAvailable as number;
  }

  async function addSeatsAsAdmin(id: string, body: unknown) {
    const admin = await loginAs(app, "admin");
    return request(app).post(`/api/events/${id}/add-seats`).set(bearer(admin)).send(body as object);
  }

  it("lets an admin add seats, increasing seats available by that amount", async () => {
    const res = await addSeatsAsAdmin(eventId, { seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ id: eventId, code: "ROCK-2030-01", seatsAvailable: 60 });
    expect(await seatsLeft()).toBe(60);
  });

  it("re-opens a sold-out event for booking", async () => {
    const [soldOutId] = await insertEvents([eventDoc({ code: "SOLD-OUT", seatsAvailable: 0 })]);
    const admin = await loginAs(app, "admin");
    await request(app).post(`/api/events/${soldOutId}/add-seats`).set(bearer(admin)).send({ seats: 2 }).expect(200);
    const user = await loginAs(app, "user");

    const res = await request(app).post(`/api/events/${soldOutId}/book`).set(bearer(user)).send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.seatsAvailable).toBe(0);
  });

  it("adds every batch when several admins add seats at the same time", async () => {
    const admin = await loginAs(app, "admin");

    await Promise.all(
      [5, 7, 8].map((seats) => request(app).post(`/api/events/${eventId}/add-seats`).set(bearer(admin)).send({ seats })),
    );

    expect(await seatsLeft()).toBe(30);
  });

  it.each([
    { case: "zero seats", body: { seats: 0 } },
    { case: "negative seats", body: { seats: -5 } },
    { case: "fractional seats", body: { seats: 2.5 } },
    { case: "seats sent as text", body: { seats: "50" } },
    { case: "a missing seats value", body: {} },
  ])("rejects $case with 400 and leaves seats unchanged", async ({ body }) => {
    const res = await addSeatsAsAdmin(eventId, body);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/seats/i);
    expect(await seatsLeft()).toBe(10);
  });

  it.each([
    { case: "an event that does not exist", id: "64b7f0c2a1b2c3d4e5f60718" },
    { case: "a malformed event id", id: "not-an-id" },
  ])("returns 404 for $case", async ({ id }) => {
    const res = await addSeatsAsAdmin(id, { seats: 5 });

    expect(res.status).toBe(404);
    expect(await seatsLeft()).toBe(10);
  });

  it("rejects a regular user with 403 and leaves seats unchanged", async () => {
    const user = await loginAs(app, "user");

    const res = await request(app).post(`/api/events/${eventId}/add-seats`).set(bearer(user)).send({ seats: 50 });

    expect(res.status).toBe(403);
    expect(await seatsLeft()).toBe(10);
  });

  it("rejects a request with no token with 401 and leaves seats unchanged", async () => {
    const res = await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 50 });

    expect(res.status).toBe(401);
    expect(await seatsLeft()).toBe(10);
  });
});
