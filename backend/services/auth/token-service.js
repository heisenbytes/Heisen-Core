// backend/services/auth/token-service.js
// Centralized token management service for JWT operations and token blacklisting.
// Refresh tokens are now DB-backed via the RefreshToken model for multi-device
// session support, rotation chains, and reuse detection.

import jwt from "jsonwebtoken";
import crypto from "crypto";
import redis from "../../config/redis.js";
import RefreshToken from "../../model/RefreshToken.js";
import User from "../../model/User.js";
import logger from "../../utilities/general/logger.js";

// ==================== TOKEN GENERATION ====================

/**
 * Generate unique JWT ID for tracking and revocation.
 */
const generateJwtId = () => crypto.randomBytes(16).toString("hex");

/**
 * Resolve the persisted token version for signing. Missing or malformed
 * versions fail closed; there is no implicit default.
 * @param {Object} user
 * @returns {number}
 */
const resolveTokenVersion = (user) => {
  if (
    typeof user?.tokenVersion !== "number" ||
    !Number.isFinite(user.tokenVersion)
  ) {
    throw new Error("User tokenVersion is missing or invalid");
  }
  return user.tokenVersion;
};

/**
 * Hash a raw token value using SHA-256 for secure storage.
 * @param {string} rawToken - The unhashed token value
 * @returns {string} SHA-256 hex digest
 */
export const hashToken = (rawToken) =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

/**
 * Sign an access token carrying the user's current tokenVersion.
 * The version claim is authoritative for access-token revocation.
 */
const signAccessToken = (user) => {
  const accessTokenExpiry = process.env.ACCESS_TOKEN_EXPIRY || "15m";
  const userId = user._id.toString();

  return jwt.sign(
    {
      UserInfo: {
        userId,
        email: user.email,
        uuid: user.uuid,
        type: "access",
        tokenVersion: resolveTokenVersion(user),
      },
      iss: process.env.JWT_ISSUER || "new-starter-backend-v1",
      aud: process.env.JWT_AUDIENCE || "new-starter-web-client",
    },
    process.env.ACCESS_TOKEN_SECRET,
    {
      expiresIn: accessTokenExpiry,
      jwtid: generateJwtId(),
    }
  );
};

/**
 * Generate an access token + a new RefreshToken document in the database.
 *
 * The raw (unhashed) refresh token value is returned so the controller can set
 * it in the HttpOnly cookie. Only the hash is persisted in MongoDB.
 *
 * @param {Object} user - Mongoose user document (must have _id, email, uuid, tokenVersion)
 * @param {string} userAgent - User-Agent header for the request
 * @param {string} ipAddress - Client IP address
 * @returns {{ accessToken: string, refreshTokenValue: string, refreshTokenId: string, accessTokenExpiresIn: string }}
 */
export const generateTokens = async (
  user,
  userAgent = "",
  ipAddress = "",
  rememberMe = false
) => {
  const accessTokenExpiry = process.env.ACCESS_TOKEN_EXPIRY || "15m";

  // ── Access Token (JWT) ──
  const accessToken = signAccessToken(user);

  // ── Refresh Token (opaque, DB-backed) ──
  const rawRefreshToken = crypto.randomBytes(40).toString("hex");
  const hashedRefreshToken = hashToken(rawRefreshToken);

  const expiresAt = rememberMe
    ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const refreshTokenDoc = await RefreshToken.create({
    token: hashedRefreshToken,
    user: user._id,
    rememberMe: rememberMe,
    expiresAt: expiresAt,
    userAgent,
    ipAddress,
    tokenVersion: resolveTokenVersion(user),
  });

  return {
    accessToken,
    refreshTokenValue: rawRefreshToken,
    refreshTokenId: refreshTokenDoc._id,
    accessTokenExpiresIn: accessTokenExpiry,
  };
};

// ==================== TOKEN VERIFICATION ====================

/**
 * Safely verify or decode a JWT.
 * Returns decoded payload, or null if completely malformed.
 */
export const safeVerifyOrDecode = (token, secret, options = {}) => {
  try {
    return jwt.verify(token, secret, options);
  } catch {
    return jwt.decode(token);
  }
};

// ==================== TOKEN REFRESH (ROTATION + REUSE DETECTION) ====================

const refreshError = (message, errorCode) => {
  const error = new Error(message);
  error.errorCode = errorCode;
  return error;
};

/**
 * Refresh an access token using a valid refresh token cookie value.
 *
 * Rotation is single-use: the old RefreshToken document is consumed with an
 * atomic conditional update before a replacement is created. If replacement
 * creation or linking fails, the old token stays revoked and no pair is returned.
 *
 * @param {string} rawRefreshToken - The unhashed refresh token from the cookie
 * @param {string} userAgent - User-Agent header from the request
 * @param {string} ipAddress - Client IP address
 * @returns {{ accessToken: string, refreshTokenValue: string, accessTokenExpiresIn: string, user: Object }}
 */
export const refreshAccessToken = async (
  rawRefreshToken,
  userAgent = "",
  ipAddress = ""
) => {
  const hashedToken = hashToken(rawRefreshToken);

  // Look up the RefreshToken document by hashed value
  const tokenDoc = await RefreshToken.findOne({ token: hashedToken }).populate("user");

  if (!tokenDoc) {
    throw refreshError("Invalid refresh token.", "SESSION_INVALID");
  }

  const ownerId =
    tokenDoc.user && tokenDoc.user._id ? tokenDoc.user._id : tokenDoc.user;

  // ── Reuse Detection ──
  // If the token is already revoked AND has a replacement, this is a reuse attempt.
  // An attacker is replaying a stolen token after the legitimate user rotated it.
  if (tokenDoc.isRevoked) {
    if (tokenDoc.replacedBy) {
      // NUCLEAR: revoke ALL tokens for this user
      await RefreshToken.updateMany({ user: ownerId }, { isRevoked: true });
      logger.warn(
        { userId: ownerId, ip: ipAddress },
        "Refresh token reuse detected — all sessions revoked"
      );
      throw refreshError(
        "Token reuse detected. All sessions have been invalidated.",
        "TOKEN_REUSE_DETECTED"
      );
    }
    throw refreshError("Refresh token has been revoked.", "TOKEN_REVOKED");
  }

  // ── Expiry Check ──
  if (tokenDoc.expiresAt < new Date()) {
    await RefreshToken.updateOne(
      { _id: tokenDoc._id, isRevoked: false },
      { $set: { isRevoked: true } }
    );
    throw refreshError("Refresh token expired.", "REFRESH_TOKEN_EXPIRED");
  }

  // ── Current user / account state / token version ──
  const user = await User.findById(ownerId).select(
    "+tokenVersion +isActive +isVerified"
  );

  if (!user) {
    await RefreshToken.updateOne(
      { _id: tokenDoc._id, isRevoked: false },
      { $set: { isRevoked: true } }
    );
    throw refreshError("User not found.", "SESSION_INVALID");
  }

  if (!user.isActive || !user.isVerified) {
    await RefreshToken.updateOne(
      { _id: tokenDoc._id, isRevoked: false },
      { $set: { isRevoked: true } }
    );
    throw refreshError(
      "Session expired. Please login again.",
      "SESSION_INVALID"
    );
  }

  if (
    typeof tokenDoc.tokenVersion !== "number" ||
    !Number.isFinite(tokenDoc.tokenVersion) ||
    typeof user.tokenVersion !== "number" ||
    !Number.isFinite(user.tokenVersion) ||
    tokenDoc.tokenVersion !== user.tokenVersion
  ) {
    await RefreshToken.updateOne(
      { _id: tokenDoc._id, isRevoked: false },
      { $set: { isRevoked: true } }
    );
    throw refreshError(
      "Session expired. Please login again.",
      "TOKEN_VERSION_MISMATCH"
    );
  }

  // ── Atomic single-use consumption ──
  // The conditional update is the compare-and-consume boundary: only one
  // concurrent request can observe isRevoked=false and win.
  const consumed = await RefreshToken.updateOne(
    {
      _id: tokenDoc._id,
      token: hashedToken,
      user: ownerId,
      tokenVersion: tokenDoc.tokenVersion,
      replacedBy: null,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    },
    { $set: { isRevoked: true } }
  );

  if (consumed.modifiedCount !== 1) {
    const current = await RefreshToken.findById(tokenDoc._id).select(
      "isRevoked replacedBy"
    );
    if (current?.isRevoked && current.replacedBy) {
      await RefreshToken.updateMany({ user: ownerId }, { isRevoked: true });
      logger.warn(
        { userId: ownerId, ip: ipAddress },
        "Refresh token reuse detected — all sessions revoked"
      );
      throw refreshError(
        "Token reuse detected. All sessions have been invalidated.",
        "TOKEN_REUSE_DETECTED"
      );
    }
    throw refreshError("Refresh token has been revoked.", "TOKEN_REVOKED");
  }

  // Re-read account/version after consuming the old token. A password change or
  // deactivation in this window must not produce a replacement pair.
  const currentUser = await User.findById(ownerId).select(
    "+tokenVersion +isActive +isVerified"
  );
  const currentTokenVersion = currentUser?.tokenVersion;
  if (
    !currentUser ||
    !currentUser.isActive ||
    !currentUser.isVerified ||
    typeof currentTokenVersion !== "number" ||
    !Number.isFinite(currentTokenVersion) ||
    currentTokenVersion !== user.tokenVersion
  ) {
    throw refreshError(
      "Session expired. Please login again.",
      "SESSION_INVALID"
    );
  }

  let tokens;
  try {
    tokens = await generateTokens(
      currentUser,
      userAgent,
      ipAddress,
      tokenDoc.rememberMe
    );
  } catch (error) {
    logger.error(
      { err: error, userId: ownerId },
      "Refresh token replacement failed after old token consumption"
    );
    throw refreshError(
      "Refresh token could not be rotated. Please login again.",
      "SESSION_INVALID"
    );
  }

  // Link old -> new. If linking fails, revoke the replacement and fail closed.
  try {
    tokenDoc.replacedBy = tokens.refreshTokenId;
    await tokenDoc.save();
  } catch (error) {
    await RefreshToken.updateOne(
      { _id: tokens.refreshTokenId, isRevoked: false },
      { $set: { isRevoked: true } }
    );
    logger.error(
      { err: error, userId: ownerId },
      "Failed to link rotated refresh token"
    );
    throw refreshError(
      "Refresh token could not be rotated. Please login again.",
      "SESSION_INVALID"
    );
  }

  return {
    ...tokens,
    user: currentUser,
    rememberMe: tokenDoc.rememberMe ?? false,
  };
};

/**
 * Check if token is about to expire (for proactive refresh).
 */
export const isTokenExpiringSoon = (token, thresholdMinutes = 5) => {
  const decoded = jwt.decode(token);
  if (!decoded || !decoded.exp) return true;

  const now = Math.floor(Date.now() / 1000);
  return decoded.exp - now < thresholdMinutes * 60;
};

// ==================== TOKEN BLACKLIST (REDIS-BACKED) ====================

/**
 * Revoke a token by its JTI. TTL is set to the remaining token lifetime.
 */
export const revokeByJti = async (jti, exp) => {
  if (!jti) return;

  const currentTime = Math.floor(Date.now() / 1000);
  const ttl = exp ? exp - currentTime : 0;

  if (ttl > 0) {
    await redis.setex(`blacklist:${jti}`, ttl, "1");
  }
};

/**
 * Check if a token JTI has been revoked.
 */
export const isTokenRevoked = async (jti) => {
  try {
    const result = await redis.get(`blacklist:${jti}`);
    return result === "1";
  } catch (error) {
    // Fail closed: a Redis outage/timeout must never be treated as "not revoked".
    logger.error({ err: error }, "Redis blacklist check failed");
    throw error;
  }
};

/**
 * Get blacklist statistics from Redis.
 */
export const getBlacklistStats = async () => {
  try {
    await redis.ping();

    const keys = await redis.keys("blacklist:*");

    if (keys.length === 0) {
      return {
        connected: true,
        revokedCount: 0,
        totalTokens: 0,
        revokedPercentage: 0,
        message: "No blacklisted tokens found",
      };
    }

    const pipeline = redis.pipeline();
    keys.forEach((key) => pipeline.get(key));

    const results = await pipeline.exec();
    const revokedCount = results.reduce((count, [err, value]) => {
      return !err && value === "1" ? count + 1 : count;
    }, 0);

    const totalTokens = keys.length;
    const revokedPercentage = (revokedCount / totalTokens) * 100;

    return {
      connected: true,
      revokedCount,
      totalTokens,
      revokedPercentage: revokedPercentage.toFixed(2),
    };
  } catch (error) {
    logger.error({ err: error }, "Redis error in getBlacklistStats");
    return {
      connected: false,
      error: error.message,
      revokedCount: 0,
      totalTokens: 0,
      revokedPercentage: 0,
    };
  }
};

export const generate2faTempToken = (userId) => {
  return jwt.sign(
    {
      UserInfo: {
        userId,
        type: "2fa",
      },
      iss: process.env.JWT_ISSUER || "new-starter-backend-v1",
      aud: process.env.JWT_AUDIENCE || "new-starter-web-client",
    },
    process.env.ACCESS_TOKEN_SECRET,
    {
      expiresIn: "10m",
    }
  );
};
