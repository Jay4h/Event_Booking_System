import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, findEvent, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

async function seatsLeft(eventId: string): Promise<number> {
  return (await findEvent(eventId))!.seatsAvailable as number;
}

async function storedBooking(id: string) {
  return mongoose.connection.db!.collection("bookings").findOne({ _id: new mongoose.Types.ObjectId(id) });
}

describe("POST /api/bookings/:id/cancel", () => {
  let app: ReturnType<typeof createApp>;
  let owner: string;
  let eventId: string;
  let bookingId: string;

  beforeEach(async () => {
    app = createApp();
    [eventId] = await insertEvents([eventDoc({ code: "ROCK-2030-01", name: "Rock Night", seatsAvailable: 100 })]);
    owner = await loginAs(app, "user", "asha@example.com");
    const booked = await request(app).post(`/api/events/${eventId}/book`).set(bearer(owner)).send({ tickets: 3 });
    expect(booked.status).toBe(201);
    bookingId = booked.body.booking.id;
    expect(await seatsLeft(eventId)).toBe(97);
  });

  function cancel(id: string, token: string) {
    return request(app).post(`/api/bookings/${id}/cancel`).set(bearer(token));
  }

  it("lets the owner cancel: marks it cancelled and returns its tickets to the seats available", async () => {
    const res = await cancel(bookingId, owner);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ id: bookingId, status: "cancelled", tickets: 3, cancelledAt: expect.any(String) });
    expect(res.body.seatsAvailable).toBe(100);
    expect(await seatsLeft(eventId)).toBe(100);

    const stored = await storedBooking(bookingId);
    expect(stored!.status).toBe("cancelled");
    expect(stored!.cancelledAt).toBeInstanceOf(Date);
  });

  it("keeps the cancelled booking on record rather than deleting it", async () => {
    await cancel(bookingId, owner);

    expect(await mongoose.connection.db!.collection("bookings").countDocuments()).toBe(1);
  });

  it("rejects cancelling the same booking twice with 409 and returns the tickets only once", async () => {
    await cancel(bookingId, owner).expect(200);

    const second = await cancel(bookingId, owner);

    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/already cancelled/i);
    expect(await seatsLeft(eventId)).toBe(100);
  });

  it("returns the tickets only once when two cancel requests arrive at the same time", async () => {
    const responses = await Promise.all([cancel(bookingId, owner), cancel(bookingId, owner), cancel(bookingId, owner)]);

    expect(responses.map((res) => res.status).sort()).toEqual([200, 409, 409]);
    expect(await seatsLeft(eventId)).toBe(100);
  });

  it.each([
    { case: "another regular user", role: "user" as const, email: "ravi@example.com" },
    { case: "an admin", role: "admin" as const, email: "admin@example.com" },
  ])("rejects $case with 403 and changes nothing", async ({ role, email }) => {
    const other = await loginAs(app, role, email);

    const res = await cancel(bookingId, other);

    expect(res.status).toBe(403);
    expect(typeof res.body.error).toBe("string");
    expect((await storedBooking(bookingId))!.status).toBe("confirmed");
    expect(await seatsLeft(eventId)).toBe(97);
  });

  it("rejects cancelling after the event has started with 400 and changes nothing", async () => {
    await mongoose.connection.db!.collection("events").updateOne({}, { $set: { startsAt: new Date(Date.now() - 60_000) } });
    await mongoose.connection.db!.collection("bookings").updateOne({}, { $set: { "event.startsAt": new Date(Date.now() - 60_000) } });

    const res = await cancel(bookingId, owner);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started|past/i);
    expect((await storedBooking(bookingId))!.status).toBe("confirmed");
    expect(await seatsLeft(eventId)).toBe(97);
  });

  it.each([
    { case: "a booking that does not exist", id: "64b7f0c2a1b2c3d4e5f60718" },
    { case: "a malformed booking id", id: "not-an-id" },
  ])("returns 404 for $case", async ({ id }) => {
    const res = await cancel(id, owner);

    expect(res.status).toBe(404);
    expect(await seatsLeft(eventId)).toBe(97);
  });

  it("rejects a request with no token with 401 and changes nothing", async () => {
    const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);

    expect(res.status).toBe(401);
    expect((await storedBooking(bookingId))!.status).toBe("confirmed");
    expect(await seatsLeft(eventId)).toBe(97);
  });
});
