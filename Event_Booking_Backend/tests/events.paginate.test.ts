import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loginAs } from "./helpers/authUsers.js";
import { bearer, eventDoc, insertEvents } from "./helpers/events.js";
import { useTestDatabase } from "./helpers/testDatabase.js";

useTestDatabase();

/**
 * Seven upcoming events (A1..A7 in date order) plus one past event that must never appear.
 * Prices include ties (100 and 300) so the price sorts must fall back to date order.
 * A4's category is a lower-case spelling of "Music" to exercise category de-duplication.
 */
const catalogue = [
  eventDoc({ code: "A1", name: "Alpha Gig", venue: "City Arena", category: "Music", startsAt: new Date("2030-01-01T19:00:00.000Z"), price: 300 }),
  eventDoc({ code: "A2", name: "Beta Show", venue: "Harbour Hall", category: "Comedy", startsAt: new Date("2030-02-01T19:00:00.000Z"), price: 100 }),
  eventDoc({ code: "A3", name: "Gamma Talk", venue: "City Library", category: "Talk", startsAt: new Date("2030-03-01T19:00:00.000Z"), price: 300 }),
  eventDoc({ code: "A4", name: "Delta Fest", venue: "Open Field", category: "music", startsAt: new Date("2030-04-01T19:00:00.000Z"), price: 400 }),
  eventDoc({ code: "A5", name: "Epsilon Night", venue: "Riverside", category: "Music", startsAt: new Date("2030-05-01T19:00:00.000Z"), price: 100 }),
  eventDoc({ code: "A6", name: "Zeta Gala", venue: "City Arena", category: "Theatre", startsAt: new Date("2030-06-01T19:00:00.000Z"), price: 500 }),
  eventDoc({ code: "A7", name: "Eta Jam", venue: "Blue Hall", category: "Music", startsAt: new Date("2030-07-01T19:00:00.000Z"), price: 200 }),
  eventDoc({ code: "PAST", name: "Old City Show", venue: "City Arena", category: "History", startsAt: new Date("2020-01-01T19:00:00.000Z"), price: 50 }),
];

const ALL_BY_DATE = ["A1", "A2", "A3", "A4", "A5", "A6", "A7"];
const UPCOMING_CATEGORIES = ["Comedy", "Music", "Talk", "Theatre"];

describe("GET /api/events/search — free-text search, sorting and pagination", () => {
  let app: ReturnType<typeof createApp>;
  let token: string;

  beforeEach(async () => {
    app = createApp();
    await insertEvents(catalogue);
    token = await loginAs(app, "user");
  });

  function search(query: Record<string, string> | string) {
    return request(app).get("/api/events/search").query(query).set(bearer(token));
  }

  function codes(res: request.Response): string[] {
    return res.body.events.map((event: { code: string }) => event.code);
  }

  describe("without page or limit (backward compatible)", () => {
    it("returns every match with a total and the category list, and no paging fields", async () => {
      const res = await search({});

      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(["categories", "events", "total"]);
      expect(codes(res)).toEqual(ALL_BY_DATE);
      expect(res.body.total).toBe(7);
      expect(res.body.categories).toEqual(UPCOMING_CATEGORIES);
    });

    it("total reflects the filters", async () => {
      const res = await search({ category: "music" });

      expect(res.status).toBe(200);
      expect(codes(res)).toEqual(["A1", "A4", "A5", "A7"]);
      expect(res.body.total).toBe(4);
    });
  });

  describe("pagination", () => {
    it.each<{ case: string; query: Record<string, string>; expected: string[]; meta: { total: number; page: number; limit: number; totalPages: number } }>([
      { case: "a middle page", query: { page: "2", limit: "3" }, expected: ["A4", "A5", "A6"], meta: { total: 7, page: 2, limit: 3, totalPages: 3 } },
      { case: "the last, partial page", query: { page: "3", limit: "3" }, expected: ["A7"], meta: { total: 7, page: 3, limit: 3, totalPages: 3 } },
      { case: "only limit given (page defaults to 1)", query: { limit: "5" }, expected: ["A1", "A2", "A3", "A4", "A5"], meta: { total: 7, page: 1, limit: 5, totalPages: 2 } },
      { case: "only page given (limit defaults to 12)", query: { page: "1" }, expected: ALL_BY_DATE, meta: { total: 7, page: 1, limit: 12, totalPages: 1 } },
      { case: "a page beyond the last", query: { page: "5", limit: "3" }, expected: [], meta: { total: 7, page: 5, limit: 3, totalPages: 3 } },
      { case: "only page given, beyond the last", query: { page: "2" }, expected: [], meta: { total: 7, page: 2, limit: 12, totalPages: 1 } },
      { case: "no matches at all", query: { name: "nothing-matches", page: "1", limit: "3" }, expected: [], meta: { total: 0, page: 1, limit: 3, totalPages: 1 } },
      { case: "the maximum limit of 50", query: { limit: "50" }, expected: ALL_BY_DATE, meta: { total: 7, page: 1, limit: 50, totalPages: 1 } },
    ])("returns $case with paging metadata", async ({ query, expected, meta }) => {
      const res = await search(query);

      expect(res.status).toBe(200);
      expect(codes(res)).toEqual(expected);
      expect(res.body).toMatchObject(meta);
      expect(res.body.categories).toEqual(UPCOMING_CATEGORIES);
    });

    it("returns events in the public event shape", async () => {
      const res = await search({ name: "Alpha", page: "1", limit: "1" });

      expect(res.body.events).toEqual([
        {
          id: expect.any(String),
          code: "A1",
          name: "Alpha Gig",
          venue: "City Arena",
          category: "Music",
          startsAt: "2030-01-01T19:00:00.000Z",
          price: 300,
          seatsAvailable: 100,
          image: null,
        },
      ]);
    });
  });

  describe("sorting", () => {
    it.each<{ case: string; query: Record<string, string>; expected: string[] }>([
      { case: "the default is soonest first", query: {}, expected: ALL_BY_DATE },
      { case: "sort=date is soonest first", query: { sort: "date" }, expected: ALL_BY_DATE },
      { case: "price-asc is cheapest first, ties by date", query: { sort: "price-asc" }, expected: ["A2", "A5", "A7", "A1", "A3", "A4", "A6"] },
      { case: "price-desc is dearest first, ties by date", query: { sort: "price-desc" }, expected: ["A6", "A4", "A1", "A3", "A7", "A2", "A5"] },
      { case: "price-asc applies before paging", query: { sort: "price-asc", page: "2", limit: "2" }, expected: ["A7", "A1"] },
      { case: "price-desc applies before paging", query: { sort: "price-desc", page: "2", limit: "3" }, expected: ["A3", "A7", "A2"] },
    ])("$case", async ({ query, expected }) => {
      const res = await search(query);

      expect(res.status).toBe(200);
      expect(codes(res)).toEqual(expected);
    });

    it("pages through events with identical price and date in a stable order", async () => {
      const startsAt = new Date("2031-01-01T19:00:00.000Z");
      await insertEvents([
        eventDoc({ code: "TIE-1", name: "Tie One", startsAt, price: 999 }),
        eventDoc({ code: "TIE-2", name: "Tie Two", startsAt, price: 999 }),
        eventDoc({ code: "TIE-3", name: "Tie Three", startsAt, price: 999 }),
      ]);

      for (const sort of ["date", "price-asc", "price-desc"]) {
        const pages: string[] = [];
        for (const page of ["1", "2", "3"]) {
          const res = await search({ name: "Tie", sort, page, limit: "1" });
          expect(res.status).toBe(200);
          expect(res.body.totalPages).toBe(3);
          pages.push(...codes(res));
        }
        expect(pages).toEqual(["TIE-1", "TIE-2", "TIE-3"]);
      }
    });
  });

  describe("free-text search (q)", () => {
    it.each<{ case: string; query: Record<string, string>; expected: string[] }>([
      { case: "matches part of the venue, ignoring case", query: { q: "CITY" }, expected: ["A1", "A3", "A6"] },
      { case: "matches part of the name, ignoring case", query: { q: "gala" }, expected: ["A6"] },
      { case: "matches name or venue", query: { q: "hall" }, expected: ["A2", "A7"] },
      { case: "regex characters are matched literally", query: { q: "City (" }, expected: [] },
      { case: "blank q is ignored", query: { q: "   " }, expected: ALL_BY_DATE },
      { case: "combines with category", query: { q: "city", category: "music" }, expected: ["A1"] },
      { case: "combines with a price range", query: { q: "city", maxPrice: "400" }, expected: ["A1", "A3"] },
      { case: "combines with a date range", query: { q: "city", from: "2030-02-01", to: "2030-12-31" }, expected: ["A3", "A6"] },
      { case: "combines with the name filter", query: { q: "city", name: "zeta" }, expected: ["A6"] },
    ])("$case", async ({ query, expected }) => {
      const res = await search(query);

      expect(res.status).toBe(200);
      expect(codes(res)).toEqual(expected);
      expect(res.body.total).toBe(expected.length);
    });

    it("combines with filters, sorting and pagination, with total counting every filtered match", async () => {
      const res = await search({ q: "city", maxPrice: "500", sort: "price-desc", page: "1", limit: "2" });

      expect(res.status).toBe(200);
      expect(codes(res)).toEqual(["A6", "A1"]);
      expect(res.body).toMatchObject({ total: 3, page: 1, limit: 2, totalPages: 2 });
    });
  });

  describe("categories", () => {
    it("lists categories of all upcoming events regardless of filters or page", async () => {
      const res = await search({ category: "Comedy", page: "1", limit: "1" });

      expect(res.status).toBe(200);
      expect(codes(res)).toEqual(["A2"]);
      expect(res.body.categories).toEqual(UPCOMING_CATEGORIES);
    });

    it("excludes categories used only by past events", async () => {
      const res = await search({});

      expect(res.status).toBe(200);
      expect(res.body.categories).not.toContain("History");
    });
  });

  describe("validation", () => {
    it.each<{ case: string; query: Record<string, string> | string; message: RegExp }>([
      { case: "page=0", query: { page: "0" }, message: /page/ },
      { case: "a non-numeric page", query: { page: "abc" }, message: /page/ },
      { case: "a fractional page", query: { page: "1.5" }, message: /page/ },
      { case: "a page beyond 10000", query: { page: "10001" }, message: /page/ },
      { case: "an enormous page that would overflow skip", query: { page: "9007199254740991", limit: "50" }, message: /page/ },
      { case: "limit=0", query: { limit: "0" }, message: /limit/ },
      { case: "limit above 50", query: { limit: "51" }, message: /limit/ },
      { case: "a non-numeric limit", query: { limit: "ten" }, message: /limit/ },
      { case: "an unknown sort", query: { sort: "bogus" }, message: /sort/ },
      { case: "a repeated page", query: "page=1&page=2", message: /page/ },
      { case: "a repeated limit", query: "limit=1&limit=2", message: /limit/ },
      { case: "a repeated q", query: "q=a&q=b", message: /q/ },
      { case: "a repeated sort", query: "sort=date&sort=price-asc", message: /sort/ },
    ])("rejects $case with 400", async ({ query, message }) => {
      const res = await search(query);

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(message);
      expect(res.body.events).toBeUndefined();
    });
  });

  it("rejects a request with no token with 401", async () => {
    const res = await request(app).get("/api/events/search").query({ q: "city", page: "1" });

    expect(res.status).toBe(401);
    expect(res.body.events).toBeUndefined();
  });
});

describe("GET /api/events/search — categories with no upcoming events", () => {
  it("returns an empty category list and zero total", async () => {
    const app = createApp();
    await insertEvents([eventDoc({ code: "OLD", category: "History", startsAt: new Date("2020-01-01T00:00:00.000Z") })]);
    const token = await loginAs(app, "user");

    const res = await request(app).get("/api/events/search").set(bearer(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ events: [], total: 0, categories: [] });
  });
});
