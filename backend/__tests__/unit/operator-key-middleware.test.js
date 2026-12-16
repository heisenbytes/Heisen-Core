// backend/__tests__/unit/operator-key-middleware.test.js
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { operatorKeyMiddleware } from "../../middleware/security/operator-key-middleware.js";
import logger from "../../utilities/general/logger.js";

vi.mock("../../utilities/general/logger.js", () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

const buildRes = () => ({
  headersSent: false,
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
});

const buildReq = (key) => ({
  requestId: "req-operator",
  originalUrl: "/api/v1/admin/editor",
  get: (header) => (header.toLowerCase() === "x-api-key" ? key : undefined),
});

describe("operatorKeyMiddleware", () => {
  const originalKeys = process.env.OPERATOR_API_KEYS;
  const originalKey = process.env.OPERATOR_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalKeys === undefined) delete process.env.OPERATOR_API_KEYS;
    else process.env.OPERATOR_API_KEYS = originalKeys;

    if (originalKey === undefined) delete process.env.OPERATOR_API_KEY;
    else process.env.OPERATOR_API_KEY = originalKey;
  });

  it("fails closed with 503 when operator key configuration is missing", () => {
    delete process.env.OPERATOR_API_KEYS;
    delete process.env.OPERATOR_API_KEY;

    const req = buildReq("supplied-key");
    const res = buildRes();
    const next = vi.fn();

    operatorKeyMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ errorCode: "OPERATOR_KEY_CONFIGURATION_INVALID" })
    );
    expect(next).not.toHaveBeenCalled();
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain("supplied-key");
  });

  it("rejects a missing key with 401 without logging it", () => {
    process.env.OPERATOR_API_KEYS = "configured-key-1,configured-key-2";

    const req = buildReq("");
    const res = buildRes();
    const next = vi.fn();

    operatorKeyMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ errorCode: "OPERATOR_KEY_MISSING" })
    );
    expect(next).not.toHaveBeenCalled();
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain("configured-key");
  });

  it("rejects a wrong key with 403 without logging either key", () => {
    process.env.OPERATOR_API_KEYS = "configured-key-1,configured-key-2";

    const req = buildReq("wrong-key");
    const res = buildRes();
    const next = vi.fn();

    operatorKeyMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ errorCode: "OPERATOR_KEY_INVALID" })
    );
    expect(next).not.toHaveBeenCalled();
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain("wrong-key");
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain("configured-key");
  });

  it("allows a valid key and calls next", () => {
    process.env.OPERATOR_API_KEYS = "configured-key-1,configured-key-2";

    const req = buildReq("configured-key-2");
    const res = buildRes();
    const next = vi.fn();

    operatorKeyMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});