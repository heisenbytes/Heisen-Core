// backend/__tests__/unit/authorization-policy.test.js
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { authorizeSelf, authorizeResource } from "../../middleware/auth/authorize.js";
import {
  AUTH_ACTIONS,
  evaluateSelfPolicy,
  isValidObjectId,
} from "../../middleware/auth/authorization-policy.js";

const ACTOR = "507f1f77bcf86cd799439011";
const OWNER = "507f1f77bcf86cd799439012";
const MALFORMED = "not-an-object-id";

const buildRes = () => ({
  headersSent: false,
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
});

const buildReq = (overrides = {}) => ({
  requestId: "req-authz",
  user: { userId: ACTOR },
  ...overrides,
});

const run = (middleware, req, res) => {
  const next = vi.fn();
  middleware(req, res, next);
  return next;
};

const expectDenied = (res, statusCode) => {
  expect(res.status).toHaveBeenCalledWith(statusCode);
  expect(res.json).toHaveBeenCalled();
};

describe("authorization policy evaluator", () => {
  it("denies unknown actions", () => {
    expect(
      evaluateSelfPolicy({ action: "user.unknown", actorId: ACTOR, ownerId: ACTOR })
    ).toEqual({ allowed: false, reason: "ACTION_UNKNOWN" });
  });

  it("denies missing actors", () => {
    expect(
      evaluateSelfPolicy({ action: AUTH_ACTIONS.USER_PROFILE_READ, actorId: undefined, ownerId: ACTOR })
    ).toEqual({ allowed: false, reason: "ACTOR_INVALID" });
  });

  it("denies missing owners", () => {
    expect(
      evaluateSelfPolicy({ action: AUTH_ACTIONS.USER_PROFILE_READ, actorId: ACTOR, ownerId: undefined })
    ).toEqual({ allowed: false, reason: "OWNER_INVALID" });
  });

  it("denies malformed actor and owner IDs", () => {
    expect(
      evaluateSelfPolicy({ action: AUTH_ACTIONS.USER_PROFILE_READ, actorId: MALFORMED, ownerId: ACTOR })
    ).toEqual({ allowed: false, reason: "ACTOR_INVALID" });
    expect(
      evaluateSelfPolicy({ action: AUTH_ACTIONS.USER_PROFILE_READ, actorId: ACTOR, ownerId: MALFORMED })
    ).toEqual({ allowed: false, reason: "OWNER_INVALID" });
  });

  it("allows matching self-resource IDs", () => {
    expect(
      evaluateSelfPolicy({ action: AUTH_ACTIONS.USER_PROFILE_UPDATE, actorId: ACTOR, ownerId: ACTOR })
    ).toEqual({ allowed: true });
  });

  it("denies cross-user access", () => {
    expect(
      evaluateSelfPolicy({ action: AUTH_ACTIONS.USER_PROFILE_UPDATE, actorId: ACTOR, ownerId: OWNER })
    ).toEqual({ allowed: false, reason: "OWNER_MISMATCH" });
  });

  it("uses strict 24-hex ObjectId validation", () => {
    expect(isValidObjectId(ACTOR)).toBe(true);
    expect(isValidObjectId(MALFORMED)).toBe(false);
    expect(isValidObjectId(ACTOR.toUpperCase())).toBe(true);
  });
});

describe("authorizeSelf middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows a matching self-resource actor", () => {
    const req = buildReq();
    const res = buildRes();

    const next = run(authorizeSelf(AUTH_ACTIONS.USER_PROFILE_READ), req, res);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("denies unknown actions without calling next", () => {
    const req = buildReq();
    const res = buildRes();

    const next = run(authorizeSelf("user.unknown"), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 403);
  });

  it("denies missing actors with 401 without calling next", () => {
    const req = buildReq({ user: undefined });
    const res = buildRes();

    const next = run(authorizeSelf(AUTH_ACTIONS.USER_PROFILE_READ), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 401);
  });

  it("denies cross-user access when an explicit owner differs", () => {
    const req = buildReq({ authz: { ownerId: OWNER } });
    const res = buildRes();

    const next = run(authorizeSelf(AUTH_ACTIONS.USER_PROFILE_UPDATE), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 403);
  });

  it("denies malformed explicit owners with 403 without calling next", () => {
    const req = buildReq({ authz: { ownerId: MALFORMED } });
    const res = buildRes();

    const next = run(authorizeSelf(AUTH_ACTIONS.USER_PROFILE_UPDATE), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 403);
  });
});

describe("authorizeResource middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("denies missing owners with 403 without calling next", () => {
    const req = buildReq();
    const res = buildRes();

    const next = run(authorizeResource(AUTH_ACTIONS.USER_PROFILE_UPDATE), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 403);
  });

  it("allows matching owners from params", () => {
    const req = buildReq({ params: { userId: ACTOR } });
    const res = buildRes();

    const next = run(authorizeResource(AUTH_ACTIONS.USER_PROFILE_UPDATE), req, res);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("denies cross-user owners from body with 403 without calling next", () => {
    const req = buildReq({ body: { userId: OWNER } });
    const res = buildRes();

    const next = run(authorizeResource(AUTH_ACTIONS.USER_PROFILE_UPDATE), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 403);
  });

  it("denies malformed owners from params with 403 without calling next", () => {
    const req = buildReq({ params: { userId: MALFORMED } });
    const res = buildRes();

    const next = run(authorizeResource(AUTH_ACTIONS.USER_PROFILE_UPDATE), req, res);

    expect(next).not.toHaveBeenCalled();
    expectDenied(res, 403);
  });
});
