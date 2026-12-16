// backend/__tests__/integration/auth-refresh.test.js
import { vi, beforeEach, afterEach, describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../../app.js";
import emailService from "../../services/email/email.service.js";
import User from "../../model/User.js";
import RefreshToken from "../../model/RefreshToken.js";
import * as cloudinaryModule from "../../services/cloudinaryService.js";
import { registerVerifyAndLogin } from "./helpers.js";

// vi.mock() is hoisted — runs before all imports are bound
vi.mock("../../services/email/email.service.js", () => {
  const mockSendVerificationEmail = vi.fn().mockResolvedValue({ success: true });
  const mockSendPasswordResetEmail = vi.fn().mockResolvedValue({ success: true });
  const mockSendWelcomeEmail = vi.fn().mockResolvedValue({ success: true });
  const mockSendResetSuccessEmail = vi.fn().mockResolvedValue({ success: true });

  const mockInstance = {
    sendVerificationEmail: mockSendVerificationEmail,
    sendPasswordResetEmail: mockSendPasswordResetEmail,
    sendWelcomeEmail: mockSendWelcomeEmail,
    sendResetSuccessEmail: mockSendResetSuccessEmail,
  };

  return {
    EmailService: vi.fn().mockImplementation(function () {
      return mockInstance;
    }),
    default: mockInstance,
  };
});

vi.mock("../../services/cloudinaryService.js", () => ({
  CloudinaryService: {
    createUserFolder: vi.fn().mockResolvedValue({ success: true })
  },
  createUserFolder: vi.fn().mockResolvedValue({ success: true })
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

const refreshCookie = (res) =>
  res.headers["set-cookie"].find((cookie) => cookie.startsWith("refresh_token="))?.split(";")[0];

describe("Suite C — Refresh Token Tests", () => {
  it("C1: Valid refresh token", async () => {
    const { agent } = await registerVerifyAndLogin(app, emailService);

    const res = await agent.post("/api/v1/auth/refresh");

    // Assert: HTTP 200
    expect(res.status).toBe(200);

    // Assert: body.data.accessToken matches JWT format
    expect(res.body.data.accessToken).toMatch(/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/);
  });

  it("C2: Expired refresh token", async () => {
    const { agent } = await registerVerifyAndLogin(app, emailService);

    vi.useFakeTimers();
    // Advance beyond common 7d refresh token expiry
    vi.advanceTimersByTime(8 * 24 * 60 * 60 * 1000);

    const res = await agent.post("/api/v1/auth/refresh");

    // Assert: HTTP 401
    expect(res.status).toBe(401);
  });

  it("C3: Revoked token (after logout)", async () => {
    const { agent } = await registerVerifyAndLogin(app, emailService);

    const loginRes = await agent.post("/api/v1/auth/refresh");
    const refreshCookieValue = refreshCookie(loginRes);
    expect(refreshCookieValue).toBeTruthy(); // Extract old session

    await agent.post("/api/v1/auth/logout");

    const refreshRes = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", refreshCookieValue);

    // Assert: HTTP 401
    expect(refreshRes.status).toBe(401);
  });

  it("C4: No cookie", async () => {
    const res = await request(app).post("/api/v1/auth/refresh");
    // Assert: HTTP 401
    expect(res.status).toBe(401);
  });

  it("C5: Tampered cookie", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", "refresh_token=garbage-not-a-real-token");

    // Assert: HTTP 401
    expect(res.status).toBe(401);
  });

  it("C6: Concurrent refresh with the same cookie: exactly one succeeds", async () => {
    const { loginRes } = await registerVerifyAndLogin(app, emailService);
    const cookie = refreshCookie(loginRes);
    expect(cookie).toBeTruthy();

    const [first, second] = await Promise.all([
      request(app).post("/api/v1/auth/refresh").set("Cookie", cookie),
      request(app).post("/api/v1/auth/refresh").set("Cookie", cookie),
    ]);

    expect([first.status, second.status].sort((a, b) => a - b)).toEqual([200, 401]);
    const success = [first, second].find((res) => res.status === 200);
    expect(success.body.data.accessToken).toBeTruthy();
  });

  it("C7: Replaying the old refresh token after rotation is rejected and revokes all sessions", async () => {
    const { loginRes } = await registerVerifyAndLogin(app, emailService);
    const cookie = refreshCookie(loginRes);
    const userId = loginRes.body.data.user.id;

    const rotated = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie);
    expect(rotated.status).toBe(200);

    const replay = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie);
    expect(replay.status).toBe(401);
    expect(replay.body.errorCode).toBe("TOKEN_REUSE_DETECTED");

    expect(
      await RefreshToken.countDocuments({ user: userId, isRevoked: false })
    ).toBe(0);
  });

  it("C8: Refresh is rejected when the account becomes inactive and the token is revoked", async () => {
    const { agent, user } = await registerVerifyAndLogin(app, emailService);

    await User.findByIdAndUpdate(user.id, { isActive: false });

    const res = await agent.post("/api/v1/auth/refresh");
    expect(res.status).toBe(401);
    expect(
      await RefreshToken.countDocuments({ user: user.id, isRevoked: false })
    ).toBe(0);
  });

  it("C9: Refresh is rejected when the user is missing and the token is revoked", async () => {
    const { agent, user } = await registerVerifyAndLogin(app, emailService);

    await User.findByIdAndDelete(user.id);

    const res = await agent.post("/api/v1/auth/refresh");
    expect(res.status).toBe(401);
    expect(
      await RefreshToken.countDocuments({ user: user.id, isRevoked: false })
    ).toBe(0);
  });

  it("C10: Stale tokenVersion is rejected on refresh and access", async () => {
    const { agent, accessToken, user } = await registerVerifyAndLogin(app, emailService);
    const before = await User.findById(user.id).select("+tokenVersion");

    await User.findByIdAndUpdate(user.id, { $inc: { tokenVersion: 1 } });
    const after = await User.findById(user.id).select("+tokenVersion");
    expect(after.tokenVersion).toBe(before.tokenVersion + 1);

    const refreshRes = await agent.post("/api/v1/auth/refresh");
    expect(refreshRes.status).toBe(401);
    expect(refreshRes.body.errorCode).toBe("TOKEN_VERSION_MISMATCH");

    const meRes = await request(app)
      .get("/api/v1/user/me")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(meRes.status).toBe(401);
    expect(meRes.body.errorCode).toBe("TOKEN_INVALID");
  });

  it("C11: Refresh with the current version succeeds and the replacement uses it", async () => {
    const { agent, user } = await registerVerifyAndLogin(app, emailService);
    const before = await User.findById(user.id).select("+tokenVersion");

    const res = await agent.post("/api/v1/auth/refresh");
    expect(res.status).toBe(200);

    const after = await User.findById(user.id).select("+tokenVersion");
    expect(after.tokenVersion).toBe(before.tokenVersion);

    const decoded = jwt.decode(res.body.data.accessToken);
    expect(decoded.UserInfo.tokenVersion).toBe(after.tokenVersion);

    const activeRefresh = await RefreshToken.findOne({
      user: user.id,
      isRevoked: false,
    });
    expect(activeRefresh.tokenVersion).toBe(after.tokenVersion);
  });
});
