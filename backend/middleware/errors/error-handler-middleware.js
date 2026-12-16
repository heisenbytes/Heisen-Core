// backend/middleware/errors/error-handler-middleware.js
import { AppError } from "../../errors/AppError.js";
import { apiResponseManager } from "../../utilities/general/response-manager.js";
import logger from "../../utilities/general/logger.js";
import { redactSensitiveData, redactText } from "../../utilities/logging/redact-log.js";

/**
 * Global error handler middleware.
 * - Detects AppError instances and formats structured responses via apiResponseManager.
 * - Falls back to a generic 500 for unexpected (non-operational) errors.
 */
export const errorHandlerMiddleware = (err, req, res, next) => {
  // Log every error to the pino logger, redacting credentials/tokens/emails.
  const statusCode = err.statusCode || 500;
  logger.error(
    {
      err: redactSensitiveData(err),
      statusCode,
      url: redactText(req.originalUrl),
    },
    "Unhandled error"
  );

  // If headers are already sent, delegate to Express default handler
  if (res.headersSent) {
    return next(err);
  }

  // ── Operational errors (AppError subclasses) ──────────────────────
  if (err instanceof AppError && err.isOperational) {
    const responsePayload = {
      statusCode: err.statusCode,
      success: false,
      message: err.message,
      errorCode: err.errorCode,
    };

    // Attach retry info for RateLimitError
    if (err.retryAfterSeconds) {
      responsePayload.data = {
        retryAfter: err.retryAfterSeconds,
        reason: err.reason,
      };
    }

    return apiResponseManager(req, res, responsePayload);
  }

  // ── Body-parser / transport errors ────────────────────────────────
  if (err.type === "entity.too.large" || err.status === 413) {
    return apiResponseManager(req, res, {
      statusCode: 413,
      success: false,
      message: "Request entity too large.",
      errorCode: "PAYLOAD_TOO_LARGE",
    });
  }

  if (err.type === "entity.parse.failed") {
    return apiResponseManager(req, res, {
      statusCode: 400,
      success: false,
      message: "Malformed JSON body.",
      errorCode: "INVALID_JSON",
    });
  }

  if (
    err.type === "encoding.unsupported" ||
    err.type === "charset.unsupported" ||
    err.status === 415
  ) {
    return apiResponseManager(req, res, {
      statusCode: 415,
      success: false,
      message: "Unsupported media type.",
      errorCode: "UNSUPPORTED_MEDIA_TYPE",
    });
  }

  // ── Unexpected / programmer errors ───────────────────────────────
  const message =
    process.env.NODE_ENV === "production"
      ? "An internal server error occurred."
      : err.message;

  return apiResponseManager(req, res, {
    statusCode: 500,
    success: false,
    message,
    errorCode: "INTERNAL_ERROR",
  });
};