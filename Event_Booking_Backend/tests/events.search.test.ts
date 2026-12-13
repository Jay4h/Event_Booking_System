import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

/**
 * Hand-picked catalogue. All upcoming except PAST-JAZZ, which must never appear
 * in search results because past events cannot be booked.
 */
const catalogue = [
  eventDoc({ code: "ROCK-NIGHT", name: "Rock Night", venue: "City Arena", category: "Music", startsAt: new Date("2030-06-15T19:30:00.000Z"), price: 499 }),
  eventDoc({ code: "JAZZ-EVE", name: "Jazz Evening", venue: "Blue Note Hall", category: "Music", startsAt: new Date("2030-07-01T20:00:00.000Z"), price: 899 }),
  eventDoc({ code: "TECH-TALK", name: "Tech Talk: Rocket Science", venue: "City Library", category: "Talk", startsAt: new Date("2030-08-20T10:00:00.000Z"), price: 0 }),
  eventDoc({ code: "COMEDY", name: "Stand-up Comedy", venue: "Laugh Factory", category: "Comedy", startsAt: new Date("2030-09-05T21:00:00.000Z"), price: 300 }),
  eventDoc({ code: "PAST-JAZZ", name: "Jazz Evening Classic", venue: "Blue Note Hall", category: "Music", startsAt: new Date("2020-01-01T20:00:00.000Z"), price: 500 }),
];

describe("GET /api/events/search", () => {
  let app: ReturnType<typeof createApp>;
  let token: string;

  beforeEach(async () => {
    app = createApp();
    await insertEvents(catalogue);
    token = await loginAs(app, "user");
  });

  async function search(query: Record<string, string>) {
    return request(app).get("/api/events/search").query(query).set(bearer(token));
  }

  function codes(res: request.Response): string[] {
    return res.body.events.map((event: { code: string }) => event.code);
  }

  it.each<{ case: string; query: Record<string, string>; expected?: string[] }>([
    { case: "no filters returns every upcoming event, soonest first", query: {}, expected: ["ROCK-NIGHT", "JAZZ-EVE", "TECH-TALK", "COMEDY"] },
    { case: "name matches part of the name, ignoring case", query: { name: "rock" }, expected: ["ROCK-NIGHT", "TECH-TALK"] },
    { case: "venue matches part of the venue, ignoring case", query: { venue: "city" }, expected: ["ROCK-NIGHT", "TECH-TALK"] },
    { case: "category matches the whole category, ignoring case", query: { category: "music" }, expected: ["ROCK-NIGHT", "JAZZ-EVE"] },
    { case: "category does not match a partial category", query: { category: "mus" }, expected: [] },
    { case: "from includes events on or after the date", query: { from: "2030-07-01T20:00:00.000Z" }, expected: ["JAZZ-EVE", "TECH-TALK", "COMEDY"] },
    { case: "to includes events on or before the date", query: { to: "2030-07-01T20:00:00.000Z" }, expected: ["ROCK-NIGHT", "JAZZ-EVE"] },
    { case: "from and to together form a date range", query: { from: "2030-07-01", to: "2030-08-31" }, expected: ["JAZZ-EVE", "TECH-TALK"] },
    { case: "a date-only to includes the whole of that day (UTC)", query: { to: "2030-06-15" }, expected: ["ROCK-NIGHT"] },
    { case: "minPrice is inclusive", query: { minPrice: "499" }, expected: ["ROCK-NIGHT", "JAZZ-EVE"] },
    { case: "maxPrice is inclusive and includes free events", query: { maxPrice: "300" }, expected: ["TECH-TALK", "COMEDY"] },
    { case: "minPrice and maxPrice together form a price range", query: { minPrice: "300", maxPrice: "500" }, expected: ["ROCK-NIGHT", "COMEDY"] },
    { case: "filters combine with AND", query: { category: "Music", maxPrice: "500" }, expected: ["ROCK-NIGHT"] },
    { case: "a date range in the past still never returns past events", query: { from: "2019-01-01", to: "2020-12-31" }, expected: [] },
    { case: "regex characters in text filters are matched literally", query: { name: "Tech Talk: Rocket (" }, expected: [] },
    { case: "blank text filters are ignored", query: { name: "   ", venue: "" }, expected: ["ROCK-NIGHT", "JAZZ-EVE", "TECH-TALK", "COMEDY"] },
  ])("$case", async ({ query, expected }) => {
    const res = await search(query);

    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(expected);
  });

  it("returns each result in the public event shape", async () => {
    const res = await search({ name: "Rock Night" });

    expect(res.body.events).toEqual([
      {
        id: expect.any(String),
        code: "ROCK-NIGHT",
        name: "Rock Night",
        venue: "City Arena",
        category: "Music",
        startsAt: "2030-06-15T19:30:00.000Z",
        price: 499,
        seatsAvailable: 100,
        image: null,
      },
    ]);
  });

  it.each<{ case: string; query: Record<string, string>; expected?: string[] }>([
    { case: "an unparseable from date", query: { from: "not-a-date" } },
    { case: "an unparseable to date", query: { to: "31/12/2030" } },
    { case: "from after to", query: { from: "2030-09-01", to: "2030-01-01" } },
    { case: "a non-numeric minPrice", query: { minPrice: "cheap" } },
    { case: "a negative maxPrice", query: { maxPrice: "-1" } },
    { case: "minPrice above maxPrice", query: { minPrice: "900", maxPrice: "100" } },
  ])("rejects $case with 400", async ({ query }) => {
    const res = await search(query);

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe("string");
    expect(res.body.events).toBeUndefined();
  });

  it("rejects a request with no token with 401", async () => {
    const res = await request(app).get("/api/events/search").query({ name: "rock" });

    expect(res.status).toBe(401);
    expect(res.body.events).toBeUndefined();
  });
});
