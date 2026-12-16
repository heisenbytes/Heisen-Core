// backend/use-cases/auth/logout.use-case.js

import RefreshToken from "../../model/RefreshToken.js";
import {
  hashToken,
  safeVerifyOrDecode,
  revokeByJti,
} from "../../services/auth/token-service.js";
import logger from "../../utilities/general/logger.js";

/**
 * Logout Use Case — Single device logout.
 *
 * Revokes the current device's refresh token and blacklists the access token JTI.
 * Returns 204 only when no refresh cookie is present (idempotent no-op).
 *
 * The caller must clear the refresh cookie only after this use case returns a
 * successful result. A revocation failure returns a non-success response and
 * leaves the cookie intact so the client can retry.
 *
 * @param {Object} dto
 * @param {string|null} dto.refreshToken - Raw refresh token from cookie
 * @param {string|null} dto.accessToken  - From Authorization header
 * @returns {Object} { success, statusCode, message, errorCode? }
 */
export async function logoutUseCase({ refreshToken, accessToken }) {
  try {
    // No refresh cookie: if an access token was presented, revoke it too;
    // otherwise this is an idempotent no-op.
    if (!refreshToken) {
      if (accessToken) {
        const decodedAccess = safeVerifyOrDecode(
          accessToken,
          process.env.ACCESS_TOKEN_SECRET,
          {
            issuer: process.env.JWT_ISSUER,
            audience: process.env.JWT_AUDIENCE,
          }
        );

        if (decodedAccess?.jti && decodedAccess.exp > Date.now() / 1000) {
          await revokeByJti(decodedAccess.jti, decodedAccess.exp);
        }
      }

      return {
        success: true,
        statusCode: 204,
        message: "No active session.",
      };
    }

    // 1. Atomically revoke the refresh token. A null result means the token is
    // already revoked or unknown; distinguish them before deciding idempotency.
    const hashedToken = hashToken(refreshToken);
    const revokedToken = await RefreshToken.findOneAndUpdate(
      { token: hashedToken, isRevoked: false },
      { isRevoked: true }
    );

    if (revokedToken) {
      logger.info(
        { userId: revokedToken.user },
        "Refresh token revoked on logout"
      );
    } else {
      const existingToken = await RefreshToken.findOne({ token: hashedToken }).select(
        "isRevoked"
      );

      if (!existingToken?.isRevoked) {
        return {
          success: false,
          statusCode: 401,
          message: "Invalid or expired session.",
          errorCode: "REFRESH_TOKEN_INVALID",
        };
      }

      logger.info(
        { userId: existingToken.user },
        "Refresh token already revoked on logout"
      );
    }

    // 2. Blacklist the access token's JTI in Redis (if provided and unexpired).
    // A failure here must not be swallowed: the access token would remain valid.
    if (accessToken) {
      const decodedAccess = safeVerifyOrDecode(
        accessToken,
        process.env.ACCESS_TOKEN_SECRET,
        {
          issuer: process.env.JWT_ISSUER,
          audience: process.env.JWT_AUDIENCE,
        }
      );

      if (decodedAccess?.jti && decodedAccess.exp > Date.now() / 1000) {
        await revokeByJti(decodedAccess.jti, decodedAccess.exp);
      }
    }

    return {
      success: true,
      statusCode: 200,
      message: "Logged out successfully.",
    };
  } catch (error) {
    logger.error({ err: error }, "Logout use-case error");

    // Fail closed: do not claim success and do not clear the cookie.
    return {
      success: false,
      statusCode: 503,
      message: "Logout could not be completed. Please try again.",
      errorCode: "LOGOUT_REVOCATION_FAILED",
    };
  }
}
