// backend/controllers/auth/logout.controller.js
import { logoutUseCase } from "../../use-cases/auth/index.js";
import { clearCookie } from "../../services/auth/cookie-service.js";
import { REFRESH_TOKEN_COOKIE_NAME, sendUseCaseResponse } from "./auth-shared.js";

/**
 * Logout Controller — Thin HTTP adapter.
 *
 * Revocation is confirmed first; the refresh cookie is cleared only after a
 * successful logout result. On failure the cookie is left intact so the client
 * can retry.
 */
export const handleLogout = async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
  const accessToken = req.headers.authorization?.replace("Bearer ", "");

  const result = await logoutUseCase({ refreshToken, accessToken });

  if (result.success) {
    clearCookie(res, REFRESH_TOKEN_COOKIE_NAME);
  }

  return sendUseCaseResponse(req, res, result);
};
