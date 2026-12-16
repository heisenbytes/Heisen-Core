// backend/middleware/auth/authorize.js
// Fail-closed Express middleware for the centralized authorization policy.
// Missing/unknown actions, missing/malformed owners, and owner mismatches are
// denied without calling next() or leaking resource existence.

import { apiResponseManager } from "../../utilities/general/response-manager.js";
import { evaluateSelfPolicy } from "./authorization-policy.js";

const deny = (req, res, statusCode, errorCode, message) =>
  apiResponseManager(req, res, {
    statusCode,
    success: false,
    message,
    errorCode,
    requestId: req?.requestId,
  });

const respond = (req, res, result) => {
  switch (result.reason) {
    case "ACTOR_INVALID":
      return deny(req, res, 401, "UNAUTHORIZED", "Unauthorized.");
    case "ACTION_UNKNOWN":
    case "OWNER_INVALID":
    case "OWNER_MISMATCH":
    default:
      return deny(req, res, 403, "FORBIDDEN", "Forbidden.");
  }
};

const resolveExplicitOwner = (req) =>
  req.authz?.ownerId ??
  req.params?.ownerId ??
  req.params?.userId ??
  req.body?.ownerId ??
  req.body?.userId;

/**
 * For current self-only routes, the authenticated actor is the resource owner.
 * An explicit req.authz.ownerId is still honored and must match.
 */
export const authorizeSelf = (action) => (req, res, next) => {
  const actorId = req.user?.userId;
  const ownerId = req.authz?.ownerId ?? actorId;
  const result = evaluateSelfPolicy({ action, actorId, ownerId });

  if (result.allowed) return next();
  return respond(req, res, result);
};

/**
 * For future owned-resource routes, an explicit owner must be supplied via
 * req.authz.ownerId, req.params.ownerId/userId, or req.body.ownerId/userId.
 * Missing owners are denied; this prevents accidental self-only fallback.
 */
export const authorizeResource = (action) => (req, res, next) => {
  const actorId = req.user?.userId;
  const ownerId = resolveExplicitOwner(req);
  const result = evaluateSelfPolicy({ action, actorId, ownerId });

  if (result.allowed) return next();
  return respond(req, res, result);
};
