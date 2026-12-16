// backend/__tests__/unit/api-json-content-type-middleware.test.js
import { describe, it, expect, vi } from "vitest";
import { apiJsonContentTypeMiddleware } from "../../middleware/core/api-json-content-type-middleware.js";

const buildRes = () => ({
  headersSent: false,
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
});

const buildReq = ({
  originalUrl = "/api/v1/auth/login",
  method = "POST",
  contentType,
  contentLength = "10",
  supportedTypes = ["application/json"],
} = {}) => {
  const headers = {};
  if (contentType !== undefined) headers["content-type"] = contentType;
  if (contentLength !== undefined) headers["content-length"] = contentLength;

  return {
    originalUrl,
    method,
    headers,
    is: (type) => supportedTypes.includes(type),
  };
};

describe("apiJsonContentTypeMiddleware", () => {
  it("allows JSON, form-encoded, and multipart API bodies", () => {
    const cases = [
      { contentType: "application/json", supportedTypes: ["application/json"] },
      {
        contentType: "application/x-www-form-urlencoded",
        supportedTypes: ["application/x-www-form-urlencoded"],
      },
      {
        contentType: "multipart/form-data",
        supportedTypes: ["multipart/form-data"],
      },
    ];

    for (const testCase of cases) {
      const req = buildReq(testCase);
      const next = vi.fn();

      apiJsonContentTypeMiddleware(req, buildRes(), next);

      expect(next).toHaveBeenCalledTimes(1);
    }
  });

  it("returns 415 for unsupported API media types without leaking internals", () => {
    const req = buildReq({
      contentType: "text/plain",
      supportedTypes: ["text/plain"],
    });
    const res = buildRes();
    const next = vi.fn();

    apiJsonContentTypeMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(415);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: "UNSUPPORTED_MEDIA_TYPE",
        message: expect.stringContaining("application/json"),
      })
    );
    expect(JSON.stringify(res.json.mock.calls)).not.toContain("stack");
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 415 when a body has no content type", () => {
    const req = buildReq({
      contentType: undefined,
      contentLength: "10",
      supportedTypes: [],
    });
    const res = buildRes();
    const next = vi.fn();

    apiJsonContentTypeMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(415);
    expect(next).not.toHaveBeenCalled();
  });

  it("does not reject bodyless API requests without a content type", () => {
    const req = buildReq({
      contentType: undefined,
      contentLength: "0",
      supportedTypes: [],
    });
    const next = vi.fn();

    apiJsonContentTypeMiddleware(req, buildRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("leaves non-API routes untouched", () => {
    const req = buildReq({
      originalUrl: "/docs/page",
      contentType: "text/html",
      contentLength: "10",
      supportedTypes: ["text/html"],
    });
    const next = vi.fn();

    apiJsonContentTypeMiddleware(req, buildRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});