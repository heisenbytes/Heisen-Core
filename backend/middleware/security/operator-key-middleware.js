// backend/middleware/security/operator-key-middleware.js
import crypto from "crypto";
import logger from "../../utilities/general/logger.js";
import { apiResponseManager } from "../../utilities/general/response-manager.js";

const OPERATOR_KEY_HEADER = "x-api-key";

const getConfiguredKeys = () => {
  const raw =
    process.env.OPERATOR_API_KEYS || process.env.OPERATOR_API_KEY || "";

  return raw
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
};

const safeTimingEqual = (supplied, configured) => {
  const suppliedBuffer = Buffer.from(supplied, "utf8");
  const configuredBuffer = Buffer.from(configured, "utf8");

  if (suppliedBuffer.length !== configuredBuffer.length) return false;

  return crypto.timingSafeEqual(suppliedBuffer, configuredBuffer);
};

/**
 * Operator-key guard for future/admin operator routes.
 *
 * Reads the key from the X-API-Key header only (never a URL query parameter),
 * compares it in constant time, and fails closed when configuration is missing
 * or invalid. Configured and supplied keys are never logged.
 */
export const operatorKeyMiddleware = (req, res, next) => {
  const configuredKeys = getConfiguredKeys();

  if (configuredKeys.length === 0) {
    logger.warn(
      { requestId: req.requestId, route: req.originalUrl },
      "Operator key configuration missing"
    );
    return apiResponseManager(req, res, {
      statusCode: 503,
      success: false,
      message: "Service temporarily unavailable.",
      errorCode: "OPERATOR_KEY_CONFIGURATION_INVALID",
    });
  }

  const suppliedKey = req.get(OPERATOR_KEY_HEADER) || "";

  if (!suppliedKey) {
    return apiResponseManager(req, res, {
      statusCode: 401,
      success: false,
      message: "Operator API key required.",
      errorCode: "OPERATOR_KEY_MISSING",
    });
  }

  const isValid = configuredKeys.some((key) => safeTimingEqual(suppliedKey, key));

  if (!isValid) {
    logger.warn(
      { requestId: req.requestId, route: req.originalUrl },
      "Invalid operator key"
    );
    return apiResponseManager(req, res, {
      statusCode: 403,
      success: false,
      message: "Forbidden.",
      errorCode: "OPERATOR_KEY_INVALID",
    });
  }

  return next();
};