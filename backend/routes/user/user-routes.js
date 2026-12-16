// backend/routes/user/user-routes.js
import express from "express";
import { getCurrentUser } from "../../controllers/user/user.controller.js";
import { updateProfile } from "../../controllers/user/update-profile.controller.js";
import { authTokenMiddleware } from "../../middleware/auth/authTokenMiddleware.js";
import { authorizeSelf } from "../../middleware/auth/authorize.js";
import { AUTH_ACTIONS } from "../../middleware/auth/authorization-policy.js";
import {
  userMeLimiter,
  updateProfileLimiter
} from "../../middleware/security/rate-limiters.js";
import { updateProfileValidationRules, updatePasswordValidationRules, toggle2faValidationRules, emailChangeValidationRules } from "../../validators/index.js";
import { handleValidationErrors } from "../../middleware/validation/validation-middleware.js";
import { emailChangeLimiter, emailConfirmLimiter, changePasswordLimiter, toggle2faLimiter } from "../../middleware/security/rate-limiters.js";
import { handleRequestEmailChange, handleConfirmEmailChange } from "../../controllers/user/email-change.controller.js";
import { handleChangePassword } from "../../controllers/user/change-password.controller.js";
import { handleToggle2fa } from "../../controllers/user/toggle-2fa.controller.js";
import { handleAvatarUpload } from "../../middleware/upload/multer-middleware.js";
import { avatarUploadLimiter } from "../../middleware/security/rate-limiters.js";
import { handleUploadAvatar } from "../../controllers/user/upload-avatar.controller.js";

const router = express.Router();

// GET /api/v1/user/me
router.get(
  "/me",
  userMeLimiter,
  authTokenMiddleware,
  authorizeSelf(AUTH_ACTIONS.USER_PROFILE_READ),
  getCurrentUser
);

// PATCH /api/v1/user/me
router.patch(
  "/me",
  updateProfileLimiter,
  authTokenMiddleware,
  authorizeSelf(AUTH_ACTIONS.USER_PROFILE_UPDATE),
  updateProfileValidationRules,
  handleValidationErrors,
  updateProfile
);

// POST /api/v1/user/profile/avatar
router.post(
  "/profile/avatar",
  avatarUploadLimiter,
  authTokenMiddleware,
  authorizeSelf(AUTH_ACTIONS.USER_AVATAR_CREATE),
  handleAvatarUpload,
  handleUploadAvatar
);

// POST /api/v1/user/email/request
router.post(
  "/email/request",
  emailChangeLimiter,
  authTokenMiddleware,
  authorizeSelf(AUTH_ACTIONS.USER_EMAIL_REQUEST),
  emailChangeValidationRules,
  handleValidationErrors,
  handleRequestEmailChange
);

// GET /api/v1/user/email/confirm/:token
// NO auth, NO validation middleware
router.get(
  "/email/confirm/:token",
  emailConfirmLimiter,
  handleConfirmEmailChange
);

// POST /api/v1/user/security/password
router.post(
  "/security/password",
  changePasswordLimiter,
  authTokenMiddleware,
  authorizeSelf(AUTH_ACTIONS.USER_PASSWORD_CHANGE),
  updatePasswordValidationRules,
  handleValidationErrors,
  handleChangePassword
);

// PATCH /api/v1/user/security/2fa
router.patch(
  "/security/2fa",
  toggle2faLimiter,
  authTokenMiddleware,
  authorizeSelf(AUTH_ACTIONS.USER_2FA_TOGGLE),
  toggle2faValidationRules,
  handleValidationErrors,
  handleToggle2fa
);

export default router;
