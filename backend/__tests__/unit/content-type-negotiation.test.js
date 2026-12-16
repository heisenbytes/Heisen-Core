// backend/__tests__/unit/content-type-negotiation.test.js
import { describe, it, expect, vi } from "vitest";
import { contentTypeNegotiationMiddleware } from "../../middleware/core/content-type-negotiation-middleware.js";

const buildReq = (originalUrl, accept) => ({
  originalUrl,
  path: new URL(originalUrl, "http://localhost").pathname,
  headers: { accept },
  ip: "127.0.0.1",
  get: (header) =>
    header.toLowerCase() === "user-agent"
      ? "vitest"
      : header.toLowerCase() === "accept-language"
        ? "en-US"
        : header.toLowerCase() === "accept-encoding"
          ? "gzip"
          : undefined,
});

const buildRes = () => ({
  setHeader: vi.fn(),
});

describe("contentTypeNegotiationMiddleware", () => {
  it("forces JSON for API routes even when Accept is text/html", () => {
    const req = buildReq("/api/v1/health", "text/html");
    const res = buildRes();
    const next = vi.fn();

    contentTypeNegotiationMiddleware(req, res, next);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "application/json; charset=utf-8"
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("keeps non-HTML negotiation for documentation/static routes", () => {
    const req = buildReq("/docs/page", "text/html");
    const res = buildRes();
    const next = vi.fn();

    contentTypeNegotiationMiddleware(req, res, next);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "text/html");
    expect(next).toHaveBeenCalledTimes(1);
  });
});