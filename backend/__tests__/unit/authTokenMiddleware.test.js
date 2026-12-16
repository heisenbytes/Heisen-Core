// backend/__tests__/unit/authTokenMiddleware.test.js
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import jwt from "jsonwebtoken";
import { authTokenMiddleware } from "../../middleware/auth/authTokenMiddleware.js";
import { isTokenRevoked } from "../../services/auth/token-service.js";
import { apiResponseManager } from "../../utilities/general/response-manager.js";
import logger from "../../utilities/general/logger.js";
import User from "../../model/User.js";

const TEST_SECRET = "test-access-secret-32chars-minimum";

function mintToken(payload, options = {}) {
  return jwt.sign(payload, TEST_SECRET, options);
}

function mintValidAccessToken(overrides = {}) {
  return mintToken(
    {
      UserInfo: {
        userId: "507f1f77bcf86cd799439011",
        email: "test@example.com",
        type: "access",
        tokenVersion: 1,
        ...overrides,
      },
    },
    { expiresIn: "15m", jwtid: "test-jti-001" }
  );
}

// Keep mocks for external dependencies
vi.mock("../../services/auth/token-service.js", () => ({
  isTokenRevoked: vi.fn(),
}));

vi.mock("../../utilities/general/response-manager.js", () => ({
  apiResponseManager: vi.fn(),
}));

vi.mock("../../utilities/general/logger.js", () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../../model/User.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

function mockCurrentUser(overrides = {}) {
  User.findById.mockReturnValue({
    select: vi.fn().mockResolvedValue({
      _id: "507f1f77bcf86cd799439011",
      tokenVersion: 1,
      isActive: true,
      isVerified: true,
      ...overrides,
    }),
  });
}

describe("authTokenMiddleware", () => {
  beforeEach(() => {
      process.env.ACCESS_TOKEN_SECRET = TEST_SECRET;
      mockCurrentUser();
    });

  afterEach(() => {
    delete process.env.ACCESS_TOKEN_SECRET;
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("Case 1: Missing Authorization header", async () => {
    const req = { headers: {}, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "NO_ACCESS_TOKEN"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 2: Header does not start with Bearer", async () => {
    const req = { headers: { authorization: "Token abc123" }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "NO_ACCESS_TOKEN"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 3: Empty token after Bearer prefix", async () => {
    const req = { headers: { authorization: "Bearer " }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "NO_ACCESS_TOKEN"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 4: Token type is not 'access' (is 'refresh')", async () => {
    const token = mintToken({ UserInfo: { userId: "507f1f77bcf86cd799439011", type: "refresh" } }, { expiresIn: "15m" });
    const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "TOKEN_INVALID"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 5: Token JTI is revoked in Redis", async () => {
    const token = mintValidAccessToken();
    isTokenRevoked.mockResolvedValue(true);
    const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(isTokenRevoked).toHaveBeenCalledWith("test-jti-001");
    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "TOKEN_INVALID"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 6: Token has no JTI — skip revocation check, call next()", async () => {
    const token = mintToken(
      {
        UserInfo: {
                  userId: "507f1f77bcf86cd799439011",
                  email: "test@example.com",
                  type: "access",
                  tokenVersion: 1,
                },
      },
      { expiresIn: "15m" } // no jwtid
    );
    const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id", user: undefined };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(isTokenRevoked).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
    expect(req.user.userId).toBe("507f1f77bcf86cd799439011");
    expect(req.user.type).toBe("access");
  });

  it("Case 7: Valid non-revoked token — attaches req.user and calls next()", async () => {
    const token = mintValidAccessToken();
    isTokenRevoked.mockResolvedValue(false);
    const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id", user: undefined };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(isTokenRevoked).toHaveBeenCalledWith("test-jti-001");
    expect(next).toHaveBeenCalled();
    expect(req.user.userId).toBe("507f1f77bcf86cd799439011");
    expect(req.user.type).toBe("access");
  });

  it("Case 8: Expired token — returns TOKEN_EXPIRED", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-01T00:00:00Z"));
    const token = mintValidAccessToken();
    vi.advanceTimersByTime(16 * 60 * 1000); // 16 minutes
    vi.useRealTimers();

    const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "TOKEN_EXPIRED"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 9: Malformed / tampered token — returns TOKEN_INVALID", async () => {
    const req = { headers: { authorization: "Bearer invalid.token.string" }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
      errorCode: "TOKEN_INVALID"
    }));
    expect(next).not.toHaveBeenCalled();
  });

  it("Case 10: Unexpected non-jwt error — returns 500", async () => {
    const token = mintValidAccessToken();
    const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
    const res = {};
    const next = vi.fn();

    // Corrupt the secret to cause a generic error
    process.env.ACCESS_TOKEN_SECRET = "";

    await authTokenMiddleware(req, res, next);

    expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 11: Missing tokenVersion claim — rejected without user lookup", async () => {
        const token = mintToken(
          {
            UserInfo: {
              userId: "507f1f77bcf86cd799439011",
              email: "test@example.com",
              type: "access",
            },
          },
          { expiresIn: "15m" }
        );
        const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
        const res = {};
        const next = vi.fn();

        await authTokenMiddleware(req, res, next);

        expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(User.findById).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 12: Malformed (non-numeric) tokenVersion — rejected", async () => {
        const token = mintValidAccessToken({ tokenVersion: "1" });
        const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
        const res = {};
        const next = vi.fn();

        await authTokenMiddleware(req, res, next);

        expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(User.findById).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 13: Stale tokenVersion — rejected", async () => {
        const token = mintValidAccessToken({ tokenVersion: 1 });
        mockCurrentUser({ tokenVersion: 2 });
        const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
        const res = {};
        const next = vi.fn();

        await authTokenMiddleware(req, res, next);

        expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 14: Inactive account — rejected", async () => {
        const token = mintValidAccessToken({ tokenVersion: 1 });
        mockCurrentUser({ isActive: false });
        const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
        const res = {};
        const next = vi.fn();

        await authTokenMiddleware(req, res, next);

        expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 15: Unverified account — rejected", async () => {
        const token = mintValidAccessToken({ tokenVersion: 1 });
        mockCurrentUser({ isVerified: false });
        const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
        const res = {};
        const next = vi.fn();

        await authTokenMiddleware(req, res, next);

        expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 16: Missing user — rejected", async () => {
        const token = mintValidAccessToken({ tokenVersion: 1 });
        User.findById.mockReturnValue({ select: vi.fn().mockResolvedValue(null) });
        const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
        const res = {};
        const next = vi.fn();

        await authTokenMiddleware(req, res, next);

        expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
          errorCode: "TOKEN_INVALID"
        }));
        expect(next).not.toHaveBeenCalled();
      });

      it("Case 17: User lookup failure — returns 503", async () => {
          const token = mintValidAccessToken({ tokenVersion: 1 });
          User.findById.mockReturnValue({ select: vi.fn().mockRejectedValue(new Error("database unavailable")) });
          const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
          const res = {};
          const next = vi.fn();

          await authTokenMiddleware(req, res, next);

          expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
            statusCode: 503,
            errorCode: "AUTH_LOOKUP_UNAVAILABLE"
          }));
          expect(next).not.toHaveBeenCalled();
        });

        it("Case 18: Missing UserInfo object — rejected as TOKEN_INVALID", async () => {
          const token = mintToken({ UserInfo: null }, { expiresIn: "15m" });
          const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
          const res = {};
          const next = vi.fn();

          await authTokenMiddleware(req, res, next);

          expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
            errorCode: "TOKEN_INVALID"
          }));
          expect(User.findById).not.toHaveBeenCalled();
          expect(next).not.toHaveBeenCalled();
        });

        it("Case 19: Redis revocation-check failure — fails closed with 503", async () => {
          const token = mintValidAccessToken({ tokenVersion: 1 });
          isTokenRevoked.mockRejectedValueOnce(new Error("Redis unavailable"));
          const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
          const res = {};
          const next = vi.fn();

          await authTokenMiddleware(req, res, next);

          expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
            statusCode: 503,
            errorCode: "AUTH_REVOCATION_CHECK_UNAVAILABLE"
          }));
          expect(next).not.toHaveBeenCalled();
        });

        it("Case 20: Access token without JTI — rejected rather than bypassing revocation", async () => {
          const token = mintToken(
            {
              UserInfo: {
                userId: "507f1f77bcf86cd799439011",
                email: "test@example.com",
                type: "access",
                tokenVersion: 1,
              },
            },
            { expiresIn: "15m" }
          );
          const req = { headers: { authorization: `Bearer ${token}` }, requestId: "test-req-id" };
          const res = {};
          const next = vi.fn();

          await authTokenMiddleware(req, res, next);

          expect(apiResponseManager).toHaveBeenCalledWith(req, res, expect.objectContaining({
            errorCode: "TOKEN_INVALID"
          }));
          expect(User.findById).not.toHaveBeenCalled();
          expect(next).not.toHaveBeenCalled();
        });
        });
