import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, findEvent, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

const original = eventDoc({
  code: "ROCK-2030-01",
  name: "Rock Night",
  venue: "City Arena",
  category: "Music",
  startsAt: new Date("2030-06-15T19:30:00.000Z"),
  price: 499,
  seatsAvailable: 200,
});

const updatedDetails = {
  code: "ROCK-2030-01",
  name: "Rock Night: Encore",
  venue: "Riverside Stadium",
  category: "Music",
  startsAt: "2030-07-20T18:00:00.000Z",
  price: 650,
  seatsAvailable: 350,
};

describe("PUT /api/events/:id", () => {
  let app: ReturnType<typeof createApp>;
  let eventId: string;
  let otherEventId: string;

  beforeEach(async () => {
    app = createApp();
    [eventId, otherEventId] = await insertEvents([original, eventDoc({ code: "JAZZ-2030-02", name: "Jazz Evening" })]);
  });

  /** The stored original must be untouched after a rejected update. */
  async function expectOriginalUnchanged() {
    expect(await findEvent(eventId)).toMatchObject({
      code: "ROCK-2030-01",
      name: "Rock Night",
      venue: "City Arena",
      price: 499,
      seatsAvailable: 200,
    });
  }

  async function putAsAdmin(id: string, body: unknown) {
    const adminToken = await loginAs(app, "admin");
    return request(app).put(`/api/events/${id}`).set(bearer(adminToken)).send(body as object);
  }

  it("lets an admin update every detail of an event", async () => {
    const res = await putAsAdmin(eventId, updatedDetails);

    expect(res.status).toBe(200);
    expect(res.body.event).toEqual({ id: eventId, ...updatedDetails, image: null });

    const stored = await findEvent(eventId);
    expect(stored).toMatchObject({ name: "Rock Night: Encore", venue: "Riverside Stadium", price: 650, seatsAvailable: 350 });
    expect((stored!.startsAt as Date).toISOString()).toBe("2030-07-20T18:00:00.000Z");
  });

  it.each([
    { case: "its own code unchanged", code: "ROCK-2030-01" },
    { case: "its own code in different letter case", code: "rock-2030-01" },
  ])("allows an update that keeps $case", async ({ code }) => {
    const res = await putAsAdmin(eventId, { ...updatedDetails, code });

    expect(res.status).toBe(200);
    expect(res.body.event.code).toBe("ROCK-2030-01");
  });

  it.each([
    { case: "another event's code", code: "JAZZ-2030-02" },
    { case: "another event's code in different letter case", code: "jazz-2030-02" },
  ])("rejects an update to $case with 409 and changes nothing", async ({ code }) => {
    const res = await putAsAdmin(eventId, { ...updatedDetails, code });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/code/i);
    await expectOriginalUnchanged();
    expect(await findEvent(otherEventId)).toMatchObject({ code: "JAZZ-2030-02", name: "Jazz Evening" });
  });

  it.each([
    { case: "a blank name", body: { ...updatedDetails, name: "  " } },
    { case: "an unparseable start date", body: { ...updatedDetails, startsAt: "soon" } },
    { case: "a negative price", body: { ...updatedDetails, price: -10 } },
    { case: "fractional seats", body: { ...updatedDetails, seatsAvailable: 1.5 } },
    { case: "a missing code", body: { ...updatedDetails, code: undefined } },
    { case: "a start date in the past", body: { ...updatedDetails, startsAt: "2020-01-01T10:00:00.000Z" } },
  ])("rejects $case with 400 and changes nothing", async ({ body }) => {
    const res = await putAsAdmin(eventId, body);

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe("string");
    await expectOriginalUnchanged();
  });

  it.each([
    { case: "an id that does not exist", id: "64b7f0c2a1b2c3d4e5f60718" },
    { case: "a malformed id", id: "not-an-id" },
  ])("returns 404 for $case", async ({ id }) => {
    const res = await putAsAdmin(id, updatedDetails);

    expect(res.status).toBe(404);
    expect(typeof res.body.error).toBe("string");
    await expectOriginalUnchanged();
  });

  it("rejects a regular user with 403 and changes nothing", async () => {
    const userToken = await loginAs(app, "user");

    const res = await request(app).put(`/api/events/${eventId}`).set(bearer(userToken)).send(updatedDetails);

    expect(res.status).toBe(403);
    await expectOriginalUnchanged();
  });

  it("rejects a request with no token with 401 and changes nothing", async () => {
    const res = await request(app).put(`/api/events/${eventId}`).send(updatedDetails);

    expect(res.status).toBe(401);
    await expectOriginalUnchanged();
  });

  it("lets an admin add, change, and clear the event image", async () => {
    const adminToken = await loginAs(app, "admin");
    const imageUrl = "https://example.com/concert.jpg";
    const addRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set(bearer(adminToken))
      .send({ ...updatedDetails, image: imageUrl });
    expect(addRes.status).toBe(200);
    expect(addRes.body.event.image).toBe(imageUrl);
    expect((await findEvent(eventId))?.image).toBe(imageUrl);

    const clearRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set(bearer(adminToken))
      .send({ ...updatedDetails, image: null });
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.event.image).toBeNull();
    expect((await findEvent(eventId))?.image).toBeNull();
  });
});
