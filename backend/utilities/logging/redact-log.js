// backend/utilities/logging/redact-log.js
// Redaction helpers for structured logs. This is intentionally additive:
// it never suppresses a log event, it only removes values that can authenticate
// or identify a user.

const SENSITIVE_KEY = /password|passwd|secret|token|api[-_]?key|authorization|cookie|session|credential|reset[-_]?token|access[-_]?token|refresh[-_]?token|email/i;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const BEARER_RE = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/g;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
const QUERY_SECRET_RE = /([?&](?:token|access_token|refresh_token|password|api_key|api-key|secret)=)[^&#]*/gi;
const ASSIGNMENT_RE = /\b(password|passwd|secret|token|api[_-]?key|authorization|cookie)\b\s*([:=])\s*("?[^"',;}\s]+"?)/gi;

const MAX_DEPTH = 6;

export const redactText = (value) => {
  if (typeof value !== "string") return value;

  let text = value
    .replace(EMAIL_RE, "[REDACTED_EMAIL]")
    .replace(BEARER_RE, "$1[REDACTED]")
    .replace(JWT_RE, "[REDACTED_TOKEN]")
    .replace(QUERY_SECRET_RE, "$1[REDACTED]")
    .replace(ASSIGNMENT_RE, "$1$2[REDACTED]");

  return text;
};

export const redactSensitiveData = (input, depth = 0, seen = new WeakSet()) => {
  if (input === null || input === undefined) return input;

  if (typeof input === "string") return redactText(input);

  if (
    typeof input === "number" ||
    typeof input === "boolean" ||
    typeof input === "bigint"
  ) {
    return input;
  }

  if (input instanceof Date) return input.toISOString();

  if (input instanceof Error) {
    return {
      name: input.name,
      code: input.code,
      message: redactText(input.message),
      stack: input.stack ? redactText(input.stack) : undefined,
      statusCode: input.statusCode,
      errorCode: input.errorCode,
    };
  }

  if (Buffer.isBuffer(input)) return `[Buffer ${input.length}]`;

  if (Array.isArray(input)) {
    if (depth >= MAX_DEPTH) return "[TRUNCATED]";
    return input.map((item) => redactSensitiveData(item, depth + 1, seen));
  }

  if (typeof input === "object") {
    if (seen.has(input)) return "[REDACTED_CIRCULAR]";
    seen.add(input);

    if (depth >= MAX_DEPTH) return "[TRUNCATED]";

    const output = {};
    for (const key of Object.keys(input)) {
      const value = input[key];
      if (SENSITIVE_KEY.test(key)) {
        output[key] =
          key.toLowerCase().includes("email") && typeof value === "string"
            ? "[REDACTED_EMAIL]"
            : "[REDACTED]";
      } else {
        output[key] = redactSensitiveData(value, depth + 1, seen);
      }
    }
    return output;
  }

  return input;
};