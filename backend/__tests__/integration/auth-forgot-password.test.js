// backend/__tests__/integration/auth-forgot-password.test.js
import { vi, beforeEach, afterEach, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../app.js";
import emailService from "../../services/email/email.service.js";
import * as cloudinaryModule from "../../services/cloudinaryService.js";
import User from "../../model/User.js";
import { TEST_USER, registerAndVerify } from "./helpers.js";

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
    EmailService: vi.fn().mockImplementation(function() {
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
  vi.stubEnv("FRONTEND_URL", "https://trusted.example");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Suite F — Forgot Password Tests", () => {
  let storedSuccessMessage = "";

  it("F1: Valid registered email", async () => {
    await registerAndVerify(app, emailService);
    
    // Clear mocks before next action to isolate metrics
    vi.clearAllMocks();

    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: TEST_USER.email });

    // Assert: HTTP 200
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    storedSuccessMessage = res.body.message;

    // Mock Assert: reset email method called once
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    
    // DB Assert: user has resetPasswordToken set
    const userInDb = await User.findOne({ email: TEST_USER.email }).select("+resetPasswordToken +resetPasswordExpiresAt");
    expect(userInDb.resetPasswordToken).toBeDefined();
    expect(userInDb.resetPasswordExpiresAt).toBeDefined();
  });

  it("F2: Non-existent email returns identical success message", async () => {
    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "nonexistent@example.com" });

    // Assert: HTTP 200
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    
    // Assert: message matches F1 EXACTLY
    if (storedSuccessMessage) {
      expect(res.body.message).toBe(storedSuccessMessage);
    }

    // Mock Assert: reset email method was NOT called
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("F3: Missing email", async () => {
    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({});
      
    expect(res.status).toBe(400);
  });

  it("F4: Invalid email format", async () => {
    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "not-an-email" });
      
    expect(res.status).toBe(400);
  });

  it("F5: Uses trusted FRONTEND_URL and ignores hostile Origin/Referer/Host headers", async () => {
    vi.stubEnv("FRONTEND_URL", "https://trusted.example");
    await registerAndVerify(app, emailService);
    vi.clearAllMocks();

    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .set("Origin", "https://attacker.example")
      .set("Referer", "https://attacker.example/reset-password")
      .set("Host", "attacker.example")
      .set("X-Forwarded-Host", "attacker.example")
      .set("X-Forwarded-Proto", "https")
      .send({ email: TEST_USER.email });

    expect(res.status).toBe(200);

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    const resetUrl = emailService.sendPasswordResetEmail.mock.calls[0][1];
    const url = new URL(resetUrl);
    expect(url.origin).toBe("https://trusted.example");
    expect(url.pathname).toBe("/reset-password");
    expect(url.searchParams.get("token")).toBeTruthy();
    expect(url.searchParams.get("id")).toBeTruthy();
    expect(resetUrl).not.toContain("attacker.example");
  });

  it("F6: Fails closed when FRONTEND_URL is missing", async () => {
    vi.stubEnv("FRONTEND_URL", "https://trusted.example");
    await registerAndVerify(app, emailService);
    vi.stubEnv("FRONTEND_URL", "");
    vi.clearAllMocks();

    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: TEST_USER.email });

    expect(res.status).toBe(500);
    expect(res.body.errorCode).toBe("RESET_URL_CONFIGURATION_INVALID");
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("F7: Fails closed when FRONTEND_URL is invalid", async () => {
    vi.stubEnv("FRONTEND_URL", "https://trusted.example");
    await registerAndVerify(app, emailService);
    vi.stubEnv("FRONTEND_URL", "not-a-url");
    vi.clearAllMocks();

    const res = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: TEST_USER.email });

    expect(res.status).toBe(500);
    expect(res.body.errorCode).toBe("RESET_URL_CONFIGURATION_INVALID");
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });
});