// backend/middleware/core/api-json-content-type-middleware.js
import { apiResponseManager } from "../../utilities/general/response-manager.js";

const API_PREFIX = "/api/v1";

const isApiRequest = (req) =>
  req.originalUrl === API_PREFIX || req.originalUrl.startsWith(`${API_PREFIX}/`);

const hasBody = (req) =>
  Boolean(req.headers["transfer-encoding"]) ||
  (req.headers["content-length"] !== undefined &&
    req.headers["content-length"] !== "0");

/**
 * API requests that carry a body must declare a media type this server can
 * handle: JSON, form-encoded, or multipart (the latter is consumed by Multer).
 * Bodyless requests are not rejected. Non-API routes are untouched so static,
 * documentation, and HTML routes keep their existing negotiation behavior.
 */
export const apiJsonContentTypeMiddleware = (req, res, next) => {
  if (!isApiRequest(req)) return next();

  if (
    req.is("application/json") ||
    req.is("application/x-www-form-urlencoded") ||
    req.is("multipart/form-data")
  ) {
    return next();
  }

  // No body and no declared media type: do not reject it.
  if (!hasBody(req)) return next();

  return apiResponseManager(req, res, {
    statusCode: 415,
    success: false,
    message:
      "Unsupported Media Type. Use application/json for JSON API requests.",
    errorCode: "UNSUPPORTED_MEDIA_TYPE",
  });
};