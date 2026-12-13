import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventCount, eventDoc, findEvent, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

describe("DELETE /api/events/:id", () => {
  let app: ReturnType<typeof createApp>;
  let eventId: string;
  let otherEventId: string;

  beforeEach(async () => {
    app = createApp();
    [eventId, otherEventId] = await insertEvents([eventDoc({ code: "ROCK-2030-01" }), eventDoc({ code: "JAZZ-2030-02" })]);
  });

  it("lets an admin delete an event and leaves other events alone", async () => {
    const adminToken = await loginAs(app, "admin");

    const res = await request(app).delete(`/api/events/${eventId}`).set(bearer(adminToken));

    expect(res.status).toBe(204);
    expect(res.text).toBe("");
    expect(await findEvent(eventId)).toBeNull();
    expect(await findEvent(otherEventId)).not.toBeNull();
    expect(await eventCount()).toBe(1);
  });

  it.each([
    { case: "an id that does not exist", id: "64b7f0c2a1b2c3d4e5f60718" },
    { case: "a malformed id", id: "not-an-id" },
  ])("returns 404 for $case and deletes nothing", async ({ id }) => {
    const adminToken = await loginAs(app, "admin");

    const res = await request(app).delete(`/api/events/${id}`).set(bearer(adminToken));

    expect(res.status).toBe(404);
    expect(typeof res.body.error).toBe("string");
    expect(await eventCount()).toBe(2);
  });

  it("returns 404 when the same event is deleted twice", async () => {
    const adminToken = await loginAs(app, "admin");
    await request(app).delete(`/api/events/${eventId}`).set(bearer(adminToken));

    const res = await request(app).delete(`/api/events/${eventId}`).set(bearer(adminToken));

    expect(res.status).toBe(404);
    expect(await eventCount()).toBe(1);
  });

  it("rejects a regular user with 403 and deletes nothing", async () => {
    const userToken = await loginAs(app, "user");

    const res = await request(app).delete(`/api/events/${eventId}`).set(bearer(userToken));

    expect(res.status).toBe(403);
    expect(await findEvent(eventId)).not.toBeNull();
  });

  it("rejects a request with no token with 401 and deletes nothing", async () => {
    const res = await request(app).delete(`/api/events/${eventId}`);

    expect(res.status).toBe(401);
    expect(await findEvent(eventId)).not.toBeNull();
  });
});
