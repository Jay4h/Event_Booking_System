import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, findEvent, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

const MINUTE_MS = 60_000;

const rockNight = eventDoc({
  code: "ROCK-2030-01",
  name: "Rock Night",
  venue: "City Arena",
  category: "Concert",
  startsAt: new Date("2030-06-15T19:30:00.000Z"),
  price: 499,
  seatsAvailable: 200,
});

async function bookingDocs() {
  return mongoose.connection.db!.collection("bookings").find().toArray();
}

async function seatsLeft(eventId: string): Promise<number> {
  return (await findEvent(eventId))!.seatsAvailable as number;
}

function userIdFrom(token: string): string {
  return (jwt.decode(token) as { sub: string }).sub;
}

describe("POST /api/events/:id/book", () => {
  let app: ReturnType<typeof createApp>;
  let token: string;
  let eventId: string;

  beforeEach(async () => {
    app = createApp();
    [eventId] = await insertEvents([rockNight]);
    token = await loginAs(app, "user");
  });

  function book(id: string, body: unknown, authToken = token) {
    return request(app).post(`/api/events/${id}/book`).set(bearer(authToken)).send(body as object);
  }

  it("books tickets, stores a confirmed booking record, and reduces seats available", async () => {
    const before = Date.now();

    const res = await book(eventId, { tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toEqual({
      id: expect.any(String),
      userId: userIdFrom(token),
      tickets: 2,
      unitPrice: 499,
      totalPrice: 998,
      status: "confirmed",
      bookedAt: expect.any(String),
      cancelledAt: null,
      event: {
        id: eventId,
        code: "ROCK-2030-01",
        name: "Rock Night",
        venue: "City Arena",
        category: "Concert",
        startsAt: "2030-06-15T19:30:00.000Z",
        image: null,
      },
    });
    expect(res.body.seatsAvailable).toBe(198);
    expect(await seatsLeft(eventId)).toBe(198);

    // The stored record has every field the spec requires.
    const bookings = await bookingDocs();
    expect(bookings).toHaveLength(1);
    const [stored] = bookings;
    expect(stored._id.toString()).toBe(res.body.booking.id);
    expect(stored.userId.toString()).toBe(userIdFrom(token));
    expect(stored.eventId.toString()).toBe(eventId);
    expect(stored.tickets).toBe(2);
    expect(stored.totalPrice).toBe(998);
    expect(stored.status).toBe("confirmed");
    expect(stored.bookedAt).toBeInstanceOf(Date);
    expect((stored.bookedAt as Date).getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect((stored.bookedAt as Date).getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it("charges the ticket price at the time of booking, even if the price changes later", async () => {
    await book(eventId, { tickets: 3 });
    await mongoose.connection.db!.collection("events").updateOne({}, { $set: { price: 999 } });

    const [stored] = await bookingDocs();
    expect(stored.unitPrice).toBe(499);
    expect(stored.totalPrice).toBe(1497);
  });

  it("keeps money to two decimal places", async () => {
    const [cheapId] = await insertEvents([eventDoc({ code: "CHEAP", price: 0.1, seatsAvailable: 10 })]);

    const res = await book(cheapId, { tickets: 3 });

    expect(res.body.booking.totalPrice).toBe(0.3);
  });

  it("allows booking exactly the remaining seats, leaving zero", async () => {
    const res = await book(eventId, { tickets: 200 });

    expect(res.status).toBe(201);
    expect(res.body.seatsAvailable).toBe(0);
    expect(await seatsLeft(eventId)).toBe(0);
  });

  it("books for the signed-in user even if the body names another user", async () => {
    const res = await book(eventId, { tickets: 1, userId: "64b7f0c2a1b2c3d4e5f60718" });

    expect(res.status).toBe(201);
    const [booking] = await bookingDocs();
    expect(booking.userId.toString()).toBe(userIdFrom(token));
  });

  describe("ticket count must be a whole number of at least 1", () => {
    it.each([
      { case: "zero tickets", tickets: 0 },
      { case: "a negative count", tickets: -2 },
      { case: "a fractional count", tickets: 1.5 },
      { case: "a count sent as text", tickets: "2" },
      { case: "a missing count", tickets: undefined },
    ])("rejects $case with 400, books nothing, and leaves seats unchanged", async ({ tickets }) => {
      const res = await book(eventId, { tickets });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/ticket/i);
      expect(await bookingDocs()).toHaveLength(0);
      expect(await seatsLeft(eventId)).toBe(200);
    });
  });

  describe("ticket count must not exceed seats available", () => {
    it("rejects one more than the seats available with 409 and a clear error", async () => {
      const res = await book(eventId, { tickets: 201 });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/200/); // tells the user how many are left
      expect(await bookingDocs()).toHaveLength(0);
      expect(await seatsLeft(eventId)).toBe(200);
    });

    it("rejects any booking for a sold-out event", async () => {
      const [soldOutId] = await insertEvents([eventDoc({ code: "SOLD-OUT", seatsAvailable: 0 })]);

      const res = await book(soldOutId, { tickets: 1 });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/sold out/i);
      expect(await seatsLeft(soldOutId)).toBe(0);
      expect(await bookingDocs()).toHaveLength(0);
    });

    it("never oversells when two bookings race for the last seats", async () => {
      const [lastSeatsId] = await insertEvents([eventDoc({ code: "LAST-3", seatsAvailable: 3 })]);

      const responses = await Promise.all([book(lastSeatsId, { tickets: 2 }), book(lastSeatsId, { tickets: 2 })]);

      expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
      expect(await seatsLeft(lastSeatsId)).toBe(1);
      expect(await bookingDocs()).toHaveLength(1);
    });

    it("gives the last single ticket to exactly one of several users booking at the same time", async () => {
      const [lastTicketId] = await insertEvents([eventDoc({ code: "LAST-1", seatsAvailable: 1 })]);
      const buyers = await Promise.all(
        ["asha", "ravi", "meera", "kabir", "zoya"].map((name) => loginAs(app, "user", `${name}@example.com`)),
      );

      const responses = await Promise.all(buyers.map((buyer) => book(lastTicketId, { tickets: 1 }, buyer)));

      const winners = responses.filter((res) => res.status === 201);
      const losers = responses.filter((res) => res.status !== 201);
      expect(winners).toHaveLength(1);
      expect(winners[0].body.seatsAvailable).toBe(0);
      expect(losers).toHaveLength(4);
      for (const res of losers) {
        expect(res.status).toBe(409);
        expect(res.body.error).toMatch(/sold out/i);
      }

      expect(await seatsLeft(lastTicketId)).toBe(0);
      const bookings = await bookingDocs();
      expect(bookings).toHaveLength(1);
      // The one booking belongs to the buyer who got the 201.
      const winnerIndex = responses.indexOf(winners[0]);
      expect(bookings[0].userId.toString()).toBe(userIdFrom(buyers[winnerIndex]));
    });

    it("never lets seats go below zero under many simultaneous bookings", async () => {
      const [lastSeatsId] = await insertEvents([eventDoc({ code: "LAST-3B", seatsAvailable: 3 })]);

      const responses = await Promise.all(Array.from({ length: 6 }, () => book(lastSeatsId, { tickets: 1 })));

      expect(responses.filter((res) => res.status === 201)).toHaveLength(3);
      expect(responses.filter((res) => res.status === 409)).toHaveLength(3);
      expect(await seatsLeft(lastSeatsId)).toBe(0);
      expect(await bookingDocs()).toHaveLength(3);
    });
  });

  describe("past events cannot be booked", () => {
    it.each([
      { case: "an event years in the past", startsAt: () => new Date("2020-03-01T18:00:00.000Z") },
      { case: "an event that started a minute ago", startsAt: () => new Date(Date.now() - MINUTE_MS) },
    ])("rejects $case with 400 and leaves seats unchanged", async ({ startsAt }) => {
      const [pastId] = await insertEvents([eventDoc({ code: "PAST", startsAt: startsAt(), seatsAvailable: 50 })]);

      const res = await book(pastId, { tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);
      expect(await seatsLeft(pastId)).toBe(50);
      expect(await bookingDocs()).toHaveLength(0);
    });
  });

  it.each([
    { case: "a malformed event id", id: "not-an-id" },
    { case: "an event that does not exist", id: "64b7f0c2a1b2c3d4e5f60718" },
  ])("returns 404 for $case and books nothing", async ({ id }) => {
    const res = await book(id, { tickets: 1 });

    expect(res.status).toBe(404);
    expect(typeof res.body.error).toBe("string");
    expect(await bookingDocs()).toHaveLength(0);
    expect(await seatsLeft(eventId)).toBe(200);
  });

  it("rejects a request with no token with 401 and books nothing", async () => {
    const res = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
    expect(await bookingDocs()).toHaveLength(0);
    expect(await seatsLeft(eventId)).toBe(200);
  });
});
