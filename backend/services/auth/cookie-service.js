// backend/services/auth/cookie-service.js
// Centralized cookie management for auth-related HTTP cookies.

// Refresh/logout/logout-all all live under /api/v1/auth; this is the
// narrowest common prefix that preserves refresh and logout cookie flows.
const AUTH_COOKIE_PATH = "/api/v1/auth";

/**
 * Build auth-cookie options from the shared security attributes and path.
 * @param {object} overrides - Per-call overrides
 * @returns {object}
 */
const buildAuthCookieOptions = (overrides = {}) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "Lax",
  path: AUTH_COOKIE_PATH,
  ...(process.env.COOKIE_DOMAIN && { domain: process.env.COOKIE_DOMAIN }),
  ...overrides,
});

/**
 * Default cookie options for auth cookies.
 * Path is scoped to /api/v1/auth so the refresh token is not sent to
 * unrelated application paths while still covering refresh/logout flows.
 */
const AUTH_COOKIE_DEFAULTS = {
  ...buildAuthCookieOptions(),
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

/**
 * Set a cookie on the response with auth-safe defaults.
 * @param {import('express').Response} res
 * @param {string} cookieName
 * @param {string} value
 * @param {object} options - Overrides for default cookie options
 */
export const setCookie = (res, cookieName, value, options = {}) => {
  const cookieOptions = { ...AUTH_COOKIE_DEFAULTS, ...options };
  res.cookie(cookieName, value, cookieOptions);
};

/**
 * Clear a cookie by expiring it immediately.
 * Uses the same path as AUTH_COOKIE_DEFAULTS so the browser matches the cookie.
 * @param {import('express').Response} res
 * @param {string} cookieName
 */
export const clearCookie = (res, cookieName) => {
  res.cookie(cookieName, "", buildAuthCookieOptions({ expires: new Date(0), maxAge: 0 }));
};

/**
 * Set the refresh_token cookie with Max-Age controlled by rememberMe preference.
 * - rememberMe: true  → 30-day persistent cookie
 * - rememberMe: false → session cookie (no maxAge, expires on browser close)
 * @param {import('express').Response} res
 * @param {string} value - The raw refresh token value
 * @param {boolean} rememberMe - Whether to persist the cookie beyond the session
 */
export const setRefreshTokenCookie = (res, value, rememberMe = false) => {
  // Shared path and security attributes; maxAge is omitted for session cookies.
  const options = buildAuthCookieOptions(
    rememberMe ? { maxAge: 30 * 24 * 60 * 60 * 1000 } : {}
  );

  res.cookie("refresh_token", value, options);
};
