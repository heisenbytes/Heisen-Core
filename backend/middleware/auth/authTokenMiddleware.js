// backend/middleware/auth/authTokenMiddleware.js
// Verifies the access token from the Authorization: Bearer <token> header.
// Checks the Redis blacklist for revoked JTIs.

import jwt from "jsonwebtoken";
import User from "../../model/User.js";
import { apiResponseManager } from "../../utilities/general/response-manager.js";
import { isTokenRevoked } from "../../services/auth/token-service.js";
import logger from "../../utilities/general/logger.js";

export const authTokenMiddleware = async (req, res, next) => {
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];

  // Check if Authorization header is missing or invalid
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return apiResponseManager(req, res, {
      statusCode: 401,
      success: false,
      message: "Unauthorized - Missing or invalid token",
      errorDetails: "Token not provided or invalid format",
      errorCode: "NO_ACCESS_TOKEN",
      requestId: req?.requestId,
    });
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return apiResponseManager(req, res, {
      statusCode: 401,
      success: false,
      message: "Unauthorized - No token provided",
      errorDetails: "Token not provided",
      errorCode: "NO_ACCESS_TOKEN",
      requestId: req?.requestId,
    });
  }

  // Token verification
  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    if (
      !decoded?.UserInfo ||
      typeof decoded.UserInfo !== "object" ||
      decoded.UserInfo.type !== "access"
    ) {
      return apiResponseManager(req, res, {
        statusCode: 401,
        success: false,
        message: "Unauthorized - Invalid token type",
        errorDetails: "Invalid token type",
        errorCode: "TOKEN_INVALID",
        requestId: req?.requestId,
      });
    }

    // ── Token version and account-state enforcement ──
    // Every application-issued access token must carry the user's current
    // tokenVersion. A missing/malformed/stale claim is rejected; there is no
    // fallback that treats a missing claim as current.
    const tokenVersion = decoded.UserInfo.tokenVersion;
    if (
      typeof tokenVersion !== "number" ||
      !Number.isFinite(tokenVersion) ||
      !Number.isInteger(tokenVersion) ||
      typeof decoded.UserInfo.userId !== "string" ||
      !decoded.UserInfo.userId
    ) {
      return apiResponseManager(req, res, {
        statusCode: 401,
        success: false,
        message: "Unauthorized - Invalid token",
        errorDetails: "Invalid token",
        errorCode: "TOKEN_INVALID",
        requestId: req?.requestId,
      });
    }

    // Access tokens must carry a JTI so revocation can be checked. A token
    // without one cannot be proven unrevoked; reject it rather than bypass.
    if (!decoded.jti) {
      return apiResponseManager(req, res, {
        statusCode: 401,
        success: false,
        message: "Unauthorized - Invalid token",
        errorDetails: "Invalid token",
        errorCode: "TOKEN_INVALID",
        requestId: req?.requestId,
      });
    }

    let currentUser;
    try {
      currentUser = await User.findById(decoded.UserInfo.userId).select(
        "+tokenVersion +isActive +isVerified"
      );
    } catch (error) {
      logger.error(
        { err: error, userId: decoded.UserInfo.userId },
        "Auth user lookup failed"
      );
      return apiResponseManager(req, res, {
        statusCode: 503,
        success: false,
        message: "Service temporarily unavailable",
        errorCode: "AUTH_LOOKUP_UNAVAILABLE",
        requestId: req?.requestId,
      });
    }

    if (
      !currentUser ||
      !currentUser.isActive ||
      !currentUser.isVerified ||
      tokenVersion !== currentUser.tokenVersion
    ) {
      return apiResponseManager(req, res, {
        statusCode: 401,
        success: false,
        message: "Unauthorized - Invalid token",
        errorDetails: "Invalid token",
        errorCode: "TOKEN_INVALID",
        requestId: req?.requestId,
      });
    }

    // Check JTI blacklist (Redis). A Redis failure must fail closed; never
    // fall through to "not revoked".
    if (decoded.jti) {
      let revoked;
      try {
        revoked = await isTokenRevoked(decoded.jti);
      } catch (error) {
        logger.error({ err: error }, "Revocation check unavailable");
        return apiResponseManager(req, res, {
          statusCode: 503,
          success: false,
          message: "Service temporarily unavailable",
          errorCode: "AUTH_REVOCATION_CHECK_UNAVAILABLE",
          requestId: req?.requestId,
        });
      }

      if (revoked) {
        return apiResponseManager(req, res, {
          statusCode: 401,
          success: false,
          message: "Unauthorized - Token has been revoked",
          errorDetails: "Token revoked",
          errorCode: "TOKEN_INVALID",
          requestId: req?.requestId,
        });
      }
    }

    // Attach current user/version, not only the stale JWT claims.
    req.user = {
      ...decoded.UserInfo,
      tokenVersion: currentUser.tokenVersion,
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      logger.debug("Access token expired — client should refresh");
      return apiResponseManager(req, res, {
        statusCode: 401,
        success: false,
        message: "Unauthorized - Expired Token",
        errorDetails: "access token expired",
        errorCode: "TOKEN_EXPIRED",
        requestId: req?.requestId,
      });
    } else if (err instanceof jwt.JsonWebTokenError) {
      return apiResponseManager(req, res, {
        statusCode: 401,
        success: false,
        message: "Unauthorized - Invalid token",
        errorDetails: "Invalid token",
        errorCode: "TOKEN_INVALID",
        requestId: req?.requestId,
      });
    } else {
      return apiResponseManager(req, res, {
        statusCode: 500,
        success: false,
        message: "Internal server error",
        errorDetails: "Error verifying token",
        requestId: req?.requestId,
      });
    }
  }
};
