// backend/__tests__/unit/sanitize-middleware.test.js
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createSanitizeMiddleware } from "../../middleware/security/sanitize-middleware.js";
import logger from "../../utilities/general/logger.js";

vi.mock("../../utilities/general/logger.js", () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

const buildReq = (overrides = {}) => ({
  requestId: "req-sanitize",
  method: "POST",
  originalUrl: "/api/v1/user/me",
  path: "/api/v1/user/me",
  ip: "127.0.0.1",
  headers: { "user-agent": "vitest" },
  body: {},
  query: {},
  params: {},
  ...overrides,
});

const buildRes = () => ({
  header: vi.fn(),
});

describe("createSanitizeMiddleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("preserves password/token fields exactly while sanitizing ordinary text", () => {
    const password = "SecretP@ss<script>alert(1)</script>";
    const token = "tok_<script>alert(2)</script>";
    const req = buildReq({
      body: {
        firstname: "<script>alert(3)</script>",
        password,
        token,
      },
    });
    const res = buildRes();
    const next = vi.fn();

    createSanitizeMiddleware(req, res, next);

    expect(req.body.firstname).not.toContain("<script>");
    expect(req.body.password).toBe(password);
    expect(req.body.token).toBe(token);
    expect(next).toHaveBeenCalled();
  });

  it("does not log original or sanitized values", () => {
    const password = "SuperSecretP@ss<script>alert(4)</script>";
    const token = "tok_<script>alert(5)</script>";
    const req = buildReq({
      body: {
        firstname: "<script>alert(6)</script>",
        password,
        token,
      },
    });
    const res = buildRes();

    createSanitizeMiddleware(req, res, vi.fn());

    const logged = JSON.stringify(logger.info.mock.calls);
    expect(logged).not.toContain(password);
    expect(logged).not.toContain(token);
    expect(logged).not.toContain("<script>");
    expect(logged).not.toContain("SuperSecretP@ss");
  });

  it("preserves sensitive query/params while sanitizing ordinary values", () => {
    const token = "tok_<script>alert(7)</script>";
    const req = buildReq({
      query: { token, q: "<script>alert(8)</script>" },
      params: { token },
    });
    const res = buildRes();

    createSanitizeMiddleware(req, res, vi.fn());

    expect(req.query.token).toBe(token);
    expect(req.params.token).toBe(token);
    expect(req.query.q).not.toContain("<script>");
  });
});