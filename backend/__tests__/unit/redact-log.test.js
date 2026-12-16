// backend/__tests__/unit/redact-log.test.js
import { describe, it, expect } from "vitest";
import {
  redactSensitiveData,
  redactText,
} from "../../utilities/logging/redact-log.js";

describe("redact-log", () => {
  it("redacts sensitive object keys while preserving ordinary fields", () => {
    const input = {
      firstname: "Ada",
      email: "ada@example.com",
      password: "p@ss<script>",
      token: "tok_123",
      nested: {
        authorization: "Bearer jwt.value.here",
        apiKey: "key_123",
      },
    };

    const redacted = redactSensitiveData(input);

    expect(redacted.firstname).toBe("Ada");
    expect(redacted.email).toBe("[REDACTED_EMAIL]");
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.token).toBe("[REDACTED]");
    expect(redacted.nested.authorization).toBe("[REDACTED]");
    expect(redacted.nested.apiKey).toBe("[REDACTED]");
    expect(JSON.stringify(redacted)).not.toContain("ada@example.com");
    expect(JSON.stringify(redacted)).not.toContain("p@ss");
    expect(JSON.stringify(redacted)).not.toContain("jwt.value.here");
  });

  it("redacts emails, bearer tokens, JWTs, query secrets, and assignments in strings", () => {
    const text =
      "user ada@example.com sent Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature?token=secret123&api_key=abc password=hunter2";

    const redacted = redactText(text);

    expect(redacted).not.toContain("ada@example.com");
    expect(redacted).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(redacted).not.toContain("secret123");
    expect(redacted).not.toContain("abc");
    expect(redacted).not.toContain("hunter2");
  });

  it("redacts Error messages and stacks", () => {
    const error = new Error("login failed for ada@example.com password=hunter2");
    error.stack = "Error: login failed for ada@example.com password=hunter2\n at fn";

    const redacted = redactSensitiveData(error);

    expect(redacted.message).not.toContain("ada@example.com");
    expect(redacted.message).not.toContain("hunter2");
    expect(redacted.stack).not.toContain("ada@example.com");
    expect(redacted.stack).not.toContain("hunter2");
    expect(redacted.name).toBe("Error");
  });

  it("does not mutate the input", () => {
    const input = { email: "ada@example.com", password: "secret" };
    redactSensitiveData(input);

    expect(input.email).toBe("ada@example.com");
    expect(input.password).toBe("secret");
  });
});