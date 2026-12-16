// backend/__tests__/unit/trusted-urls.test.js

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  buildEmailChangeConfirmUrl,
  buildFrontendLoginUrl,
  buildPasswordResetUrl,
  getTrustedFrontendOrigin,
} from "../../config/trusted-urls.js";

describe("trusted-urls", () => {
  beforeEach(() => {
    vi.stubEnv("FRONTEND_URL", "https://app.example.com/");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the trusted origin and ignores a trailing slash", () => {
    expect(getTrustedFrontendOrigin()).toBe("https://app.example.com");
  });

  it("builds a reset URL with encoded token and user id", () => {
    const url = new URL(buildPasswordResetUrl({ token: "a/b c", userId: "42" }));

    expect(url.origin).toBe("https://app.example.com");
    expect(url.pathname).toBe("/reset-password");
    expect(url.searchParams.get("token")).toBe("a/b c");
    expect(url.searchParams.get("id")).toBe("42");
  });

  it("builds an email-change confirm URL under /api/v1", () => {
    const url = new URL(buildEmailChangeConfirmUrl("a b"));

    expect(url.origin).toBe("https://app.example.com");
    expect(url.pathname.startsWith("/api/v1/user/email/confirm/")).toBe(true);
    expect(decodeURIComponent(url.pathname.split("/").pop())).toBe("a b");
    expect(url.search).toBe("");
  });

  it("builds a login redirect with a reason", () => {
    const url = new URL(buildFrontendLoginUrl("email-changed"));

    expect(url.origin).toBe("https://app.example.com");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("reason")).toBe("email-changed");
  });

  it.each([
    ["empty", ""],
    ["invalid", "not-a-url"],
    ["wrong protocol", "ftp://app.example.com"],
    ["credentials", "https://user:pass@app.example.com"],
    ["query", "https://app.example.com?x=1"],
    ["fragment", "https://app.example.com#x"],
    ["subpath", "https://app.example.com/app"],
  ])("rejects %s FRONTEND_URL", (_label, value) => {
    vi.stubEnv("FRONTEND_URL", value);
    expect(() => getTrustedFrontendOrigin()).toThrow();
  });

  it("rejects a missing FRONTEND_URL", () => {
    const original = process.env.FRONTEND_URL;
    delete process.env.FRONTEND_URL;

    expect(() => getTrustedFrontendOrigin()).toThrow(/FRONTEND_URL/);

    if (original === undefined) {
      delete process.env.FRONTEND_URL;
    } else {
      process.env.FRONTEND_URL = original;
    }
  });
});