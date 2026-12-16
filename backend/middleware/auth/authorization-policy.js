// backend/middleware/auth/authorization-policy.js
// Centralized authorization policy registry for current self-only routes.
// There are no role/permission or target-owner fields in the User/RefreshToken
// schemas, so this policy does not invent RBAC or new resource schemas.

export const AUTH_ACTIONS = Object.freeze({
  USER_PROFILE_READ: "user.profile.read",
  USER_PROFILE_UPDATE: "user.profile.update",
  USER_AVATAR_CREATE: "user.avatar.create",
  USER_EMAIL_REQUEST: "user.email.request",
  USER_PASSWORD_CHANGE: "user.password.change",
  USER_2FA_TOGGLE: "user.twofa.toggle",
  AUTH_LOGOUT_ALL: "auth.logout.all",
});

const KNOWN_ACTIONS = new Set(Object.values(AUTH_ACTIONS));

// Strict 24-character ObjectId shape. Do not use loose isValid() semantics.
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const isValidObjectId = (value) =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);

/**
 * Evaluate a self-resource policy. The actor and owner must both be valid
 * ObjectId strings and strictly equal. Unknown actions are denied.
 *
 * @param {{ action: string, actorId?: string, ownerId?: string }} input
 * @returns {{ allowed: boolean, reason?: string }}
 */
export const evaluateSelfPolicy = ({ action, actorId, ownerId }) => {
  if (!KNOWN_ACTIONS.has(action)) {
    return { allowed: false, reason: "ACTION_UNKNOWN" };
  }
  if (!isValidObjectId(actorId)) {
    return { allowed: false, reason: "ACTOR_INVALID" };
  }
  if (!isValidObjectId(ownerId)) {
    return { allowed: false, reason: "OWNER_INVALID" };
  }
  if (actorId !== ownerId) {
    return { allowed: false, reason: "OWNER_MISMATCH" };
  }
  return { allowed: true };
};
