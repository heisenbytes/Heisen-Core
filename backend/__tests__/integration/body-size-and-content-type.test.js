// backend/__tests__/integration/body-size-and-content-type.test.js
import request from "supertest";
import { describe, it, expect } from "vitest";
import app from "../../app.js";

describe("Body size and API content-type contracts", () => {
  it("rejects oversized JSON with 413 and a safe JSON error", async () => {
    const oversized = JSON.stringify({ data: "x".repeat(2 * 1024 * 1024) });

    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send(oversized);

    expect(res.status).toBe(413);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("PAYLOAD_TOO_LARGE");
    expect(JSON.stringify(res.body)).not.toContain("stack");
  });

  it("returns JSON for API health even when Accept is text/html", async () => {
    const res = await request(app)
      .get("/api/v1/health")
      .set("Accept", "text/html");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(res.body.success).toBe(true);
  });

  it("returns a JSON validation error for API requests even when Accept is text/html", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Accept", "text/html")
      .send({});

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(res.body.success).toBe(false);
  });

  it("returns 415 for an unsupported API media type with a body", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "text/plain")
      .send("email=test@example.com&password=secret");

    expect(res.status).toBe(415);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("does not reject a bodyless API POST", async () => {
    const res = await request(app).post("/api/v1/auth/login");

    expect(res.status).not.toBe(415);
    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toContain("application/json");
  });
});