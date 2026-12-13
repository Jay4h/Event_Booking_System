import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("GET /health", () => {
  it("returns status ok", async () => {
    const res = await request(createApp()).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("CORS", () => {
  it("allows the configured frontend to preflight API requests", async () => {
    const res = await request(createApp())
      .options("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");

    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(res.headers["access-control-allow-methods"]).toContain("POST");
    expect(res.headers["access-control-allow-headers"]).toContain("Content-Type");
  });

  it.each(["PUT", "DELETE"])("allows the configured frontend to preflight %s requests to events", async (method) => {
    const res = await request(createApp())
      .options("/api/events/64b7f0c2a1b2c3d4e5f60718")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", method)
      .set("Access-Control-Request-Headers", "authorization, content-type");

    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(res.headers["access-control-allow-methods"]).toContain(method);
    expect(res.headers["access-control-allow-headers"]).toContain("Authorization");
  });

  it("does not allow an unconfigured origin", async () => {
    const res = await request(createApp())
      .options("/api/auth/login")
      .set("Origin", "http://example.com")
      .set("Access-Control-Request-Method", "POST");

    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
