
## Defect Record  DEF-001
Date: 2026-03-10T07:00:00Z
QA Run: 1
Type: CONSTITUTION
Severity: CRITICAL
Route To: Requirements Analyst
Phase: Phase 1  Technical Design / Spec Analysis
Description: FR-010 mandates returning access tokens in the response body for Redux memory, which directly violates Constitution I.5 (Tokens must never be placed in... response bodies accessible to JavaScript).
Evidence: spec.md defines FR-010. Implementation faithfully returns access tokens in JSON responses (apiResponseManager). Constitution I.5 forbids this.
Acceptance Criterion: FR-010
Resolution Required: Requirements Analyst must either amend Constitution I.5 to allow access tokens in response bodies for JS memory storage, OR alter FR-010 to use purely HttpOnly cookies for both tokens.

## Defect Record — DEF-002
Date: 2026-03-24T13:20:00Z
QA Run: 2
Type: IMPL
Severity: CRITICAL
Route To: Implementation Engineer
Phase: Phase 3 — User Story 1 (Registration)
Description: Signup page defaultValues use camelCase field names (`firstName`, `lastName`) but the Zod schema (`signupSchema`) and backend validation expect lowercase (`firstname`, `lastname`). This prevents form submission from passing validation.
Evidence: @frontend/src/app/(auth)/signup/page.jsx:69-70 uses `firstName`, `lastName` in defaultValues; @frontend/src/lib/validations/auth-schemas.js:46-56 defines schema with `firstname`, `lastname`; backend validationRules.js:104-162 expects `firstname`, `lastname`
Acceptance Criterion: FR-001 — User registration with email and password
Resolution Required: Change `defaultValues` in signup/page.jsx to use lowercase field names matching the Zod schema: `firstname`, `lastname`
Status: OPEN

## Defect Record — DEF-003
Date: 2026-03-24T13:20:00Z
QA Run: 2
Type: CONSTITUTION
Severity: CRITICAL
Route To: Implementation Engineer
Phase: Phase 5 — User Story 2 (Login/Security)
Description: Change Password use case does NOT revoke all user sessions after password change, violating Rule S5 (password-changing operations MUST revoke all sessions). The use case only hashes and saves the new password without incrementing tokenVersion or revoking RefreshToken documents.
Evidence: @backend/use-cases/user/change-password.use-case.js:14-56 — no tokenVersion increment, no RefreshToken.updateMany call. Compare to @backend/use-cases/auth/reset-password.use-case.js:85 which has both mechanisms.
Acceptance Criterion: Rule S5 — Session revocation safety
Resolution Required: Add `user.tokenVersion += 1` and `RefreshToken.updateMany({ user: userId, isRevoked: false }, { isRevoked: true })` to change-password.use-case.js per the pattern in reset-password.use-case.js
Status: OPEN

## Defect Record — DEF-004
Date: 2026-03-24T13:20:00Z
QA Run: 2
Type: IMPL
Severity: MEDIUM
Route To: Implementation Engineer
Phase: Phase 8 — User Story 4 (2FA)
Description: Toggle 2FA rate limiter allows 50 requests per 15 minutes, which is overly permissive for a security-sensitive operation that requires password verification.
Evidence: @backend/middleware/security/rate-limiters.js:179-187 — toggle2faLimiter has max: 50
Acceptance Criterion: FR-029 — Rate limiting on security endpoints
Resolution Required: Reduce max from 50 to 5-10 requests per 15 minutes for toggle2faLimiter
Status: OPEN

## Defect Status Update  QA Run 3 (2026-03-24T15:45:00Z)

### DEF-001 Status: OPEN
- Date Updated: 2026-03-24T15:45:00Z
- Note: Still pending Requirements Analyst decision on Constitution amendment. Implementation is technically correct (access token never persisted, only in memory), but ultra-strict reading of VIII.5 forbids response-body placement entirely.
- Blocker: YES

### DEF-002 Status: CLOSED  FIXED
- Date Fixed: 2026-03-24T15:45:00Z
- Resolution: Signup form defaultValues in rontend/src/app/(auth)/signup/page.jsx now uses lowercase irstname/lastname matching Zod schema and backend expectations.
- Evidence: Line 52-57 verified in code review.
- Blocker: NO

### DEF-003 Status: OPEN
- Date Updated: 2026-03-24T15:45:00Z
- Classification: SECURITY VULNERABILITY  critical priority
- Threat: Password change does not revoke sessions, allowing attackers with compromised tokens to retain access after password change.
- Note: Compare
eset-password.use-case.js (lines 85-93) which correctly implements 	okenVersion++ and RefreshToken.updateMany(). change-password.use-case.js missing both.
- Blocker: YES

### DEF-004 Status: CLOSED  FIXED
- Date Fixed: 2026-03-24T15:45:00Z
- Resolution: 	oggle2faLimiter in ackend/middleware/security/rate-limiters.js now set to max: 5 per 15 minutes (reduced from 50).
- Evidence: Line 177 verified in code review.
- Blocker: NO

---

## QA Run 3 Verdict Summary

**REJECT** due to:
- DEF-001: OPEN (pending Constitution amendment)
- DEF-003: OPEN (security vulnerability  unresolved)

**Resolved**:
- DEF-002:  FIXED
- DEF-004:  FIXED

---

## Defect Status Update — QA Run 6 (2026-03-27T03:25:00Z)

### DEF-001 Status: **STILL OPEN — MISCLASSIFIED IN PRIOR RUN**
- **Prior Claim (Run 5)**: CLOSED as "FALSE POSITIVE"
- **Current Assessment**: **INCORRECT CLOSURE**. Design conflict between FR-010 and Constitution §VIII.5 was never resolved, only re-interpreted.
- **Retry Count**: 4th rejection — **USER ESCALATION REQUIRED**
- **Blocker**: YES
- **Evidence**: Constitution §VIII.5 forbids tokens in JS-accessible responses; FR-010 mandates access token in response body. Requires constitutional amendment or spec change.

### DEF-003 Status: **STILL OPEN — SECURITY VULNERABILITY**
- **Prior Claim (Run 5)**: CLOSED as "OUT OF SCOPE"
- **Current Assessment**: **INCORRECT CLOSURE**. Password change is a security-critical operation covered by Rule S5. The vulnerability exists in the implementation regardless of spec scope.
- **Retry Count**: 3rd occurrence — **MANDATORY ESCALATION TRIGGERED**
- **Blocker**: YES
- **Threat**: Attacker retains session access after password change. User expects security reset but sessions persist.
- **Required Fix**: Add `tokenVersion += 1` and `RefreshToken.updateMany()` to `change-password.use-case.js`

### DEF-005 Status: **STILL OPEN — 46 VIOLATIONS CONFIRMED**
- **Prior Claim (Run 5)**: CLOSED as "FALSE ALERT" (claimed only 1 dev-guarded occurrence)
- **Current Assessment**: **INCORRECT CLOSURE**. Grep search confirms **46 console.* calls** across 19 production files, not just the single development-guarded log.
- **Retry Count**: 1st rejection this run
- **Blocker**: YES
- **Evidence**: Run `grep -R "console.(log|error|warn)" backend/ --include="*.js"` → 46 matches

---

## Defect Record — DEF-006
Date: 2026-03-27T03:25:00Z
QA Run: 6
Type: IMPL
Severity: MEDIUM
Route To: Implementation Engineer
Phase: Phase 1 — Setup
Description: Cookie path in cookie-service.js is "/" not "/api/v1/auth/refresh" per T003 specification. This causes refresh token to be sent with all API requests, not just the refresh endpoint, expanding attack surface.
Evidence: cookie-service.js:13 — AUTH_COOKIE_DEFAULTS.path = "/"; cookie-service.js:64 — setRefreshTokenCookie uses path "/". Task T003 explicitly requires: "change AUTH_COOKIE_DEFAULTS.path from "/" to "/api/v1/auth/refresh"".
Acceptance Criterion: T003 — Cookie path restriction
Resolution Required: Update AUTH_COOKIE_DEFAULTS.path to "/api/v1/auth/refresh" and update setRefreshTokenCookie path accordingly
Status: OPEN

## Defect Record — DEF-007
Date: 2026-03-27T03:25:00Z
QA Run: 6
Type: IMPL
Severity: LOW
Route To: Delivery Planner / Implementation Engineer
Phase: Phase 2 — Foundational
Description: Login rate limiter configured to 10 requests per 5 minutes, but spec assumptions document states 5 per 15 minutes. Implementation is more permissive than specification (2x the requests, 3x shorter window).
Evidence: rate-limiters.js:12 — max: 10, windowMs: 5*60*1000. spec.md assumptions (line 199): "login (5 attempts per 15 minutes per IP)". Also note mismatch: window is 5min not 15min.
Acceptance Criterion: Spec assumptions — Rate limiting section
Resolution Required: Align implementation with spec (5/15min) OR update spec to reflect actual values (10/5min)
Status: OPEN

---

## QA Run 6 Verdict Summary

**REJECT** due to:
- DEF-001: OPEN (4th rejection — user escalation required)
- DEF-003: OPEN (3rd occurrence — security vulnerability, mandatory escalation)
- DEF-005: OPEN (46 console.* violations, previous closure incorrect)

**New Defects**:
- DEF-006: OPEN (cookie path deviation)
- DEF-007: OPEN (rate limit threshold mismatch)

**Escalation Required**: YES — DEF-001 (4th), DEF-003 (3rd security)
Date: 2026-03-24T15:55:00Z
QA Run: 4
Type: CONSTITUTION
Severity: CRITICAL
Route To: Implementation Engineer
Phase: Phase 10 — Polish
Description: Production backend contains raw `console.log` / `console.error` calls across middleware and core modules. Constitution §XI.1 forbids `console.log` in production code paths and requires use of `emitLogMessage()` or structured logger. Additionally, some console statements risk logging sensitive data.
Evidence: occurrences in `backend/app.js` (console.log), `backend/config/redis.js` (console.warn), `backend/middleware/core/logging-middleware.js` (console.error), `backend/middleware/security/helmet-middleware.js` (console.log). Use grep to enumerate: `grep -R "console.(log|error|warn)" backend/`.
Acceptance Criterion: Constitution §XI.1 compliance; remove all `console.*` from production code paths and replace with structured logging utility.
Resolution Required: Replace `console.*` usages with `emitLogMessage()` or integrate `pino` structured logger; ensure no sensitive data is logged. Provide commit reference demonstrating replacements and run a code scan to confirm no remaining `console.*` occurrences.
Status: OPEN

---

## Defect Record — DEF-008
Date: 2026-03-29T14:11:00Z
QA Run: 7 (Test Suite Audit)
Type: INFRA
Severity: CRITICAL
Route To: Implementation Engineer
Phase: Phase 1 — Setup
Description: token-utils.test.js imports from "../../utilities/auth/token-utils.js" but this file does NOT exist. The test file expects functions (generateTokens, verifyRefreshToken, refreshAccessToken, etc.) that are actually implemented in services/auth/token-service.js. This causes 0 tests to run from this file and breaks coverage reporting.
Evidence: @backend/__tests__/unit/token-utils.test.js:12 imports from "../../utilities/auth/token-utils.js"; @backend/utilities/auth/ directory contains only crypto-utils.js, hash-utils.js, user-data-utils.js — NO token-utils.js
Acceptance Criterion: T2 (Test files must target existing modules)
Resolution Required: Either: (1) Create backend/utilities/auth/token-utils.js with the expected exports, OR (2) Delete token-utils.test.js and remove the entry from vitest.config.js coverage include array
Status: OPEN

---

## Defect Record — DEF-009
Date: 2026-03-29T14:11:00Z
QA Run: 7 (Test Suite Audit)
Type: COVERAGE_GAP
Severity: HIGH
Route To: Delivery Planner
Phase: Phase 2 — Foundational
Description: Rule S4 (Token reuse detection) is explicitly noted in constitution §VI.4 as lacking a dedicated integration test. The refreshAccessToken() function in token-service.js:127-138 implements nuclear revocation when reuse is detected, but this behavior is NOT explicitly verified by any test.
Evidence: @backend/services/auth/token-service.js:127-138 implements reuse detection; constitution.md §VI.4 notes "Note: Lacks a dedicated integration test. Add test before promoting to 'fully verified.'"
Acceptance Criterion: Rule S4 — Token reuse detection
Resolution Required: Add integration test that: (1) Logs in to get refresh token, (2) Refreshes to rotate token, (3) Attempts to use old (revoked) token, (4) Asserts 401 response AND queries DB to verify ALL user's RefreshToken documents are revoked
Status: OPEN

---

## Defect Record — DEF-010
Date: 2026-03-29T14:11:00Z
QA Run: 7 (Test Suite Audit)
Type: COVERAGE_GAP
Severity: HIGH
Route To: Delivery Planner
Phase: Phase 7 — User Story 5
Description: Rule S5 (Password reset session revocation) is partially tested in auth-reset-password.test.js but the test does NOT explicitly verify that all sessions are revoked. The test only verifies password change and that old password no longer works — it does not query RefreshToken collection or verify session invalidation.
Evidence: @backend/__tests__/integration/auth-reset-password.test.js:63-94 tests reset flow but only asserts password hash change (line 81) and login failure with old password (line 87); constitution.md §VI.5 notes "Note: Lacks a dedicated integration test."
Acceptance Criterion: Rule S5 — Password reset session revocation
Resolution Required: Add assertion to reset password test: After successful reset, query RefreshToken collection and assert all tokens for that user have isRevoked: true
Status: OPEN

---

## Defect Record — DEF-011
Date: 2026-03-29T14:11:00Z
QA Run: 7 (Test Suite Audit)
Type: IMPL
Severity: HIGH
Route To: Implementation Engineer
Phase: Phase 1 — Setup
Description: cookie-service.test.js uses dynamic imports (vi.resetModules() + await import()) inside test functions (lines 49-59, 64). This violates Rule T2 which states "vi.mock() is hoisted. Never mock inside beforeEach with dynamic imports. Modules are already loaded by import time." The pattern can cause unreliable test behavior.
Evidence: @backend/__tests__/unit/cookie-service.test.js:49-59 uses dynamic import inside test "D3: secure flag follows environment"; line 64 uses dynamic import inside test "D4: clearCookie uses matching path"
Acceptance Criterion: Rule T2 (Vitest hoisting compliance)
Resolution Required: Refactor tests to use static imports at top of file; use vi.spyOn() or mock pattern that respects hoisting; remove vi.resetModules() inside tests
Status: OPEN

---

## Defect Record — DEF-012
Date: 2026-03-29T14:11:00Z
QA Run: 7 (Test Suite Audit)
Type: COVERAGE_GAP
Severity: MEDIUM
Route To: Delivery Planner
Phase: Phase 1.5
Description: Health check endpoint (/api/v1/health) has NO test coverage despite Phase 1.5 marking it as complete. Constitution §IX.3 requires health check endpoint and §IX.5 requires it to verify database connectivity.
Evidence: No test file exists for health endpoint in @backend/__tests__/integration/; checkpoint-log.md Phase 1.5 claims "Health check endpoint ✅"
Acceptance Criterion: Constitution §IX.3, §IX.5 — Health check with DB verification
Resolution Required: Create integration test for GET /api/v1/health asserting: (1) HTTP 200, (2) response body contains success: true, (3) database status is "connected" or equivalent
Status: OPEN

---

## Defect Record — DEF-013
Date: 2026-03-29T14:11:00Z
QA Run: 7 (Test Suite Audit)
Type: COVERAGE_GAP
Severity: HIGH
Route To: Delivery Planner
Phase: Phase 2.x+
Description: User management endpoints (change-password, email-change, toggle-2fa, update-profile, upload-avatar) have controllers implemented but NO integration tests. Rule B8 requires every new API endpoint to have integration tests covering happy path, validation failure, and authorization failure.
Evidence: Controllers exist in @backend/controllers/user/ but no corresponding test files in @backend/__tests__/integration/; endpoints registered in routes but untested
Acceptance Criterion: Rule B8 (Integration test requirements for new endpoints)
Resolution Required: Create integration tests for: PUT /api/v1/user/change-password, PUT /api/v1/user/email-change, PUT /api/v1/user/toggle-2fa, PUT /api/v1/user/profile, POST /api/v1/user/avatar — each covering happy path, validation failure (400), and auth failure (401)
Status: OPEN

---

## CTO Audit Deferred Findings (2026-12-15)

The following findings are deferred/open and are not implemented by the Task 1 governance reconciliation. Status is as of 2026-12-15. This section is a tracking index; the CTO report remains the source of detail. Do not treat these rows as normative requirements until a separate task/plan resolves them.

| ID | Finding | Severity | Status |
|---|---|---|---|
| C-01 | Password-reset/email-change links built from request Origin/Referer/Host; no configurable base URL | Critical | Open — C-01 implemented; final verification pending W3 Task 6 |
| C-02 | No refresh-token reuse-detection atomicity/revocation test; production returns 500 on reuse (login path) | High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-03 | Protected access/refresh paths do not enforce the authoritative current account state and persisted tokenVersion | High | Open/pending final verification; tokenVersion enforcement implemented/static review complete; W3 Task 6 required |
| C-04 | Logout returns 200 despite revocation failure; cookie cleared before confirmation | High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-05 | Redis revocation-check failures can fail open because isTokenRevoked catches the Redis error and returns false | High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-06 | User input sanitization with password/token preservation and operator-key protection | High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-07 | Excessive 30 MB JSON body limit and missing safe 413 handling | High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-08 | API Content-Type/response negotiation can return HTML for Accept: text/html and lacks JSON 415/400 handling | Medium | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-09 | Sensitive data in logs (passwords, tokens, cookies, email addresses, sensitive query/header values) | Medium-High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| C-10 | HTTP caching headers may permit sensitive response caching | High/Medium | Open/deferred |
| C-11 | logout-all.use-case.js increments tokenVersion and revokes refresh-token documents, but authTokenMiddleware.js does not consult tokenVersion, so access tokens may remain valid until their 15-minute expiry | Medium | Open/deferred |
| C-12 | Email-change refresh-token field correction (corrected from “Outdated dependencies…”): RefreshToken.deleteMany({ userId: user._id }) does not match the RefreshToken.user reference | Low | Open/deferred |
| C-13 | Environment/secret validation: validate-env.js checks required secret presence but does not validate secret strength/format or rotation | Medium | Open/deferred |
| C-14 | Dependency audit: backend full 67 (6 critical/32 high/19 moderate/10 low); production-only 57; frontend full 30 (2/12/14/2), production-only 12 (1/8/2/1) | High | Open / pending final verification; W1 Task 2A assessment complete; B01–B05 remediation applied and statically reviewed for production dependency changes only; vulnerability closure, runtime compatibility, and final full/production audits remain unverified; final audit pending |
| C-15 | No CI/CD, containerization, graceful Redis/Bull shutdown | High | Open/deferred (operational); Redis graceful shutdown implemented in backend/index.js; CI/CD, containerization/manifests, monitoring/backups not implemented; Bull queue not initialized; W3 Task 6 gates unrun |
| C-16 | No API rate limiting on expensive endpoints (conditional) | Medium/Low | Open/deferred |
| C-17 | No request validation/limits on some routes (conditional) | Low-Medium | Open/deferred |
| C-18 | Frontend forgot-password success message uses dangerouslySetInnerHTML with translated content interpolating the user email without sanitization, creating an XSS risk | Low | Open/deferred |
| C-19 | No CORS origin allowlist tests | Medium | Open/deferred |
| C-20 | Frontend login uses the returnTo query parameter directly in router.push without same-origin/allowlist validation, creating a potential open-redirect risk | Low | Potential/Open |
| C-21 | MAPPING CONFLICT: CTO review records dead/broken modules and unused dependencies, including the middleware auth re-export to missing ./auth.js and dead barrel; Spec Kit .specify/memory/constitution.md records no test for email send failures | Medium-Low (unresolved mapping) | Open/deferred; identity/mapping unresolved; do not close/rename/reassign |
| C-22 | No test for 404/error envelope | Medium | Open/deferred |
| C-23 | Informational — centralized self-resource authorization policy implemented; no current IDOR/BOLA exploit established | Informational | Implemented (static review); open/pending W3 verification; no RBAC/new roles/exploited |
| A-01 | Change-password increments tokenVersion but middleware does not enforce; refresh docs not explicitly revoked | High | Open/pending final verification; implementation and static review complete; W3 Task 6 required |
| A-02 | 2FA login integration returns 500 instead of 200; SMTP credentials rejected | Medium | Open/test isolation |
| A-03 | Frontend lint crashes in eslint-config-next flat config | Medium | Open/unverified; configuration implemented |
| A-04 | Frontend tests unexecutable: no runner/devDeps/test script | Medium | Open/tooling |
| A-05 | Refresh cookie path `/`; page-route middleware false negative | Medium | Open; `/api/v1/auth` retained; frontend hotfix removes page middleware redirects and relies on AuthBootstrap/guards; no test infrastructure; manual regression cases documented; pending W3 verification |

Preserved with original IDs. No finding has been closed by this governance task.

### Unnumbered source discrepancy — password-reset revocation gap (pending user review)

| Item | Description | Provenance | Disposition |
|---|---|---|---|
| Password-reset revocation gap (no finding ID) | Password reset revokes refresh tokens but does not revoke access tokens; no logout-all/access-token epoch. | Current canonical C-04 row before Task 2F; not present in the original audit attachment `Heisen-Core-CTO-Review.md`; no identifiable original finding ID in the accessible audit or existing artifacts. | Explicitly labeled, unnumbered source discrepancy; not assigned to C-04 or any other finding; pending user review. |

---

## Workstream 1/2/3 master roadmap, C-14 dependency record, and traceability (Task 2B, 2026-12-15)

This is the canonical master roadmap. It is the only master roadmap in the repository. `checkpoint-log.md` contains only the documentation-task checkpoint, not a competing roadmap. Status is as of 2026-12-15. No finding has been closed by Task 1, Task 2A, or this documentation task.

### 1. Exact sequential order and dependencies

Required order:

`W1 Task 1 → W1 Task 2 → W1 Task 3 → W1 Task 4 → W2 Stage 1 → W2 Stage 2 → W2 Stage 3 → W3 Task 5 → W3 Task 6`

No task or stage is skipped, merged, reordered, or invented. W1 Task 2 is split into **2A** (read-only dependency assessment) and **2B** (the original documentation). The 2026-12-15 follow-up corrects this roadmap's stage scope and C-14 assignment; it is documentation-only and is not a new W1/W2/W3 task. W1 Task 4 is C-14 dependency remediation; W3 Task 5 is the frontend test runner (A-04); W3 Task 6 is the final full verification gate. W2 Stages 1–3 are the CTO audit's production-security remediation stages. Their internal contents are user-approved (§5); the order and the statuses below are fixed.

Dependencies:
- W1 Task 2 depends on W1 Task 1 (governance baseline).
- W1 Task 3 and W1 Task 4 depend on W1 Task 2's documented dependency/tooling plan; any test/lint dependencies must appear in that matrix.
- W2 Stage 1 depends on W1 Task 4 (C-14 dependency remediation) and on W1 Task 2's dependency plan for dependency-adjacent remediation.
- W2 Stage 2 depends on W2 Stage 1.
- W2 Stage 3 depends on W2 Stage 2.
- W3 Task 5 depends on W1 Task 2, W1 Task 3, W1 Task 4, and W2 Stages 1–3, or on an explicit user-approved resequencing.
- W3 Task 6 depends on W3 Task 5 and completion of W2 Stages 1–3.

### 2. Execution status for every task

| Order | Workstream | Task / stage | Purpose | Status | Dependencies | Notes |
|---:|---|---|---|---|---|---|
| 1 | W1 | Task 1 | Reconcile Spec Kit governance and HEISEN-CORE constitution | **COMPLETE** | — | Commit `47dff4d344a3f8b155863f48046e98cb293785c2`; pushed only to `001-auth-session-starter`. No finding closed. |
| 2 | W1 | Task 2 — 2A | Read-only dependency risk assessment | **COMPLETE** | W1 Task 1 | No repo changes; C-14 remains open; lockfiles unchanged. |
| 3 | W1 | Task 2 — 2B | Original master roadmap, C-14 dependency record, and traceability matrix | **COMPLETE** | W1 Task 1, 2A | Commit `83f6e30f6830936f9c2247aebb82715a42bc8ffb`; C-14 remains open; C-21 mapping unresolved; the follow-up corrects stage scope and the C-14 assignment. |
| 4 | W1 | Task 3 | Restore a real, working frontend lint gate | **CONFIGURATION IMPLEMENTED; STATICALLY REVIEWED — LINT EXECUTION DEFERRED TO W3 TASK 6** | W1 Task 2 | A-03 configuration implemented; no lint/test/build/audit run; W3 Task 6 must execute/verify lint. |
| 5 | W1 | Task 4 | Reviewed dependency remediation (C-14) | **B01–B05 REMEDIATED AND STATICALLY REVIEWED FOR PRODUCTION DEPENDENCY CHANGES; W1 TASK 4 IMPLEMENTED & STATICALLY VERIFIED WITH RUNTIME/LINT/TEST/BUILD/AUDIT DEFERRED TO W3 TASK 6. A-04 TEST/TOOLING PRE-EXISTING UNDECLARED IMPORTS AND MAJOR-MIGRATION DEFERRALS REMAIN OPEN/BLOCKED.** | W1 Task 2 | C-14 remediation owned here; B01 implemented; B02 removed the unused "server" dependency and added the direct handlebars ^4.7.7 runtime dependency; B03 removed 14 confirmed-unused backend direct dependencies; B04 upgraded axios ^1.22.0, zod ^4.6.7, js-cookie ^3.0.8, and next-intl ^4.9.2 (resolved 4.17.3); B05 upgraded express ^4.22.3, body-parser ^1.20.9, cookie-parser ^1.4.7, jsonwebtoken ^9.0.3, express-validator ^7.3.2, swagger-jsdoc ^6.3.0, and mongoose ^8.24.15, and retained multer 1.4.4/nodemailer 7.0.13/uuid 9.0.1/bcrypt 5.1.1 with documented major-version blockers; server/hbs remain absent; static phantom-dependency scan is clean for B01–B05-introduced changes, with six pre-existing A-04/tooling undeclared imports reserved for W3 Task 5; @swc/helpers peer optional and runtime compatibility unverified; C-14 remains open pending final audit; A-04 test-runner scope is W3 Task 5. |
| 6 | W2 | Stage 1 | CTO production-security remediation stage 1 (user-approved) | **NOT STARTED** | W1 Task 4; W1 Task 2 plan | User-approved scope in §5; no contents pending review. |
| 7 | W2 | Stage 2 | CTO production-security remediation stage 2 (user-approved) | **NOT STARTED** | W2 Stage 1 | User-approved scope in §5; no contents pending review. |
| 8 | W2 | Stage 3 | CTO production-security remediation stage 3 (user-approved) | **NOT STARTED** | W2 Stage 2 | User-approved scope in §5; no contents pending review. |
| 9 | W3 | Task 5 | Frontend test runner (A-04) | **NOT STARTED** | W1 Task 2/3/4; W2 Stages 1–3 | A-04; makes the suite executable without weakening assertions; no test-runner install or test run in this task. |
| 10 | W3 | Task 6 | Final full verification gate | **NOT STARTED** | W3 Task 5; W2 Stages 1–3 | Includes backend unit/integration, frontend lint/tests, and audits if in scope. |

W1 Task 2A/2B statuses reflect the actual work: 2A was read-only and made no repository changes; 2B is the original documentation commit `83f6e30f6830936f9c2247aebb82715a42bc8ffb`. The 2026-12-15 follow-up is a separate documentation correction, not a new task; it is not marked complete until reviewed and pushed. No dependency is labeled fixed. No finding is closed.

### 3. C-14 dependency record (Task 2A evidence; C-14 remains open)

**Task 2A mode:** read-only, no package changes, no lockfile edits, no installs, no audits re-run in this task. `backend/package-lock.json`, `frontend/package-lock.json`, and root `package-lock.json` were reported unchanged. No finding is fixed.

**Package-entry vs unique-advisory terminology:** `npm audit` keys its `vulnerabilities` map by package, not by advisory. The “findings” counts below are **package entries**; “unique advisories” counts de-duplicated advisory URLs/GHSAs. The historical 7 Critical / 34 High is a **package-entry** count, not a unique-advisory count. Do not conflate them.

| Root / scope | Package entries | Unique advisories | Entry severity C/H/M/L | Advisory severity C/H/M/L |
|---|---:|---:|---|---|
| backend full | 67 | 212 | 6 / 32 / 19 / 10 | 9 / 105 / 83 / 15 |
| backend production | 57 | 184 | 6 / 26 / 15 / 10 | 9 / 93 / 68 / 14 |
| frontend full | 30 | 115 | 2 / 12 / 14 / 2 | 5 / 51 / 54 / 5 |
| frontend production | 12 | 90 | 1 / 8 / 2 / 1 | 4 / 38 / 44 / 4 |
| Combined package entries | 97 full / 69 production | 327 per-root sum full / 274 production | 8 / 44 / 33 / 12 full; 7 / 34 / 17 / 11 production | 14 / 156 / 137 / 20 full; 13 / 131 / 112 / 18 production |
| Cross-root unique union | — | 267 full / 242 production | — | — |

The cross-root union accounts for 60 shared full-audit advisories and 32 shared production advisories (notably axios/form-data/follow-redirects in both roots). A combined per-root sum is not a unique-advisory total. Production unique Critical/High is **144** (13 Critical, 131 High); 13/131 is the advisory-level figure, while 7/34 is the production package-entry figure.

**Production package/advisory summary (lockfile-resolved; `Direct` is npm audit `isDirect`; installed versions from `npm ls`; the audit itself is lockfile-only):**

| Package | Direct | Installed | C/H | M/L | `fixAvailable` | Notes |
|---|---|---|---:|---:|---|---|
| tar | false | 6.2.0 | 22 | 4 | true | Via `bcrypt > @mapbox/node-pre-gyp`; build/install path, not login request path |
| handlebars | false | 4.7.7 | 7 | 4 | `server@0.0.3` downgrade | Via unused nested `server`/`hbs` |
| mongoose | true | 8.0.1 | 6 | 5 | true | Used models/DB; mongodb 7.10 path may require Mongoose 9.13.6 |
| cross-spawn | false | 7.0.3 | 3 | 0 | true | Via unused `archiver`/glob |
| mongodb | false | 6.2.0, 7.1.0 | 1 | 0 | true | Driver; Mongoose 9 path |
| proxy-addr | false | 2.0.7 | 1 | 0 | true | Via Express |
| axios | true | 1.7.2 | 14 | 20 | true | Direct but no static backend imports; frontend has its own axios |
| multer | true | 1.4.4 | 10 | 1 | `multer@2.5.0` major | Used avatar upload; major migration |
| brace-expansion | false | 1.1.11, 2.0.1 | 5 | 3 | true | Transitive |
| engine.io | false | 6.5.5 | 4 | 0 | true | Via unused nested `server`/socket.io |
| nodemailer | true | 7.0.13 | 4 | 16 | `nodemailer@10.6.7` major | Used email provider; major compatibility spike |
| js-yaml | false | 4.1.0 | 3 | 2 | true | Transitive |
| minimatch | false | 3.1.2, 5.1.6, 9.0.5 | 3 | 2 | true | Transitive |
| path-to-regexp | false | 0.1.7, 6.2.2 | 3 | 0 | true | Transitive |
| body-parser | true | 1.20.2 | 2 | 1 | true | Via Express |
| form-data | false | 4.0.5 | 1 | 0 | true | Via axios |
| @faker-js/faker | true | 8.4.1 | 1 | 0 | `@faker-js/faker@10.6.0` major | Unused |
| socket.io-parser | false | 4.2.4 | 2 | 0 | true | Via unused nested socket.io |
| ws | false | 8.17.1 | 2 | 1 | true | Via socket.io |
| compression | false | 1.7.4 | 1 | 0 | true | Transitive |
| dicer | false | 0.2.5 | 1 | 0 | `multer@2.5.0` | Via multer |
| glob | false | 10.4.5, 7.1.6, 7.2.3 | 1 | 2 | `swagger-jsdoc@1.2.1` downgrade | Transitive; downgrade not recommended |
| jws | false | 3.2.2 | 1 | 0 | true | Via jsonwebtoken |
| lodash | false | 4.17.21 | 1 | 1 | true | Transitive |
| validator | false | 13.12.0 | 1 | 1 | true | Via express-validator |
| express | true | 4.19.2 | 0 | 1 | true | Used server framework |
| hbs | false | 4.2.0 | 0 | 1 | `server@0.0.3` downgrade | Via unused nested server |
| baseline-browser-mapping | false | 2.10.9 | 0 | 1 | true | Transitive |
| follow-redirects | false | 1.15.11 | 0 | 1 | true | Via axios |
| moment | true | 2.30.1 | 0 | 1 | true | Direct but no static imports |
| morgan | true | 1.10.0 | 0 | 3 | true | Direct but no static imports |
| qs | false | 6.11.0, 6.15.0 | 0 | 4 | true | Transitive |
| uuid | true | 10.0.0, 8.3.2, 9.0.1 | 0 | 1 | `uuid@14.0.3` major | Used; major migration |
| @babel/core | false | 7.29.0 | 0 | 1 | true | Transitive |
| cookie | false | 0.4.0, 0.4.1, 0.4.2, 0.6.0 | 0 | 1 | `server@0.0.3` downgrade | Via nested server |
| formidable | false | 2.1.2, 3.5.4 | 0 | 1 | true | Transitive |
| on-headers | false | 1.0.2 | 0 | 1 | true | Transitive |
| send | false | 0.18.0 | 0 | 1 | true | Transitive |
| serve-static | false | 1.15.0 | 0 | 1 | true | Transitive |

**Frontend production summary:** `next` 15.5.4 (direct, 18 C/H + 20 M/L, audit fix `15.5.29`), `axios` 1.14.0 (direct, 12 + 22, true), `zod` 4.3.6 (direct, 1 + 0, true), `js-cookie` 3.0.5 (direct, 1 + 0, true), `next-intl` 4.8.3 (direct, 0 + 2, true), `nanoid` 3.3.11 (3 + 0, true), `sharp` 0.34.5 (3 + 0, `next@15.5.29` parent), `postcss` 8.4.31/8.5.8 (2 + 2, `next@15.5.29` parent), `form-data` 4.0.5 (1 + 0, true), `source-map-js` 1.2.1 (1 + 0, true), `follow-redirects` 1.15.11 (0 + 1, true). No unused frontend production direct dependency was identified from the manifest/entry-point review.

**Carrier/parent entries (zero direct advisories; not independent findings):** `@mapbox/node-pre-gyp`, `bull`, `busboy`, `cookie-parser`, `csurf`, `express-session`, `express-validator`, `mailtrap`, `node-cron`, `resend`, `response-time`, `rimraf`, `server`, `socket.io`, `socket.io-adapter`, `svix`, and `swagger-jsdoc` (backend). `swagger-jsdoc` is used by `backend/docs/swagger/index.js`; its audit suggestion is a major downgrade to `1.2.1`, not a recommended path. Frontend production has no zero-direct-advisory carrier entries.

**Unused/legacy backend direct dependencies (static evidence; verify before removal):**

| Package | Evidence | Expected elimination / note |
|---|---|---|
| `server` | No import/require; self-named external dependency; app uses `index.js` | Eliminates handlebars/hbs, socket.io/engine.io/ws/socket.io-parser, csurf/express-session/response-time/compression/formidable, nested body-parser/path-to-regexp/cookie, and the largest cluster |
| `archiver` | No import/require | Eliminates cross-spawn, archiver glob/minimatch/brace-expansion, lodash archiver path |
| `axios` | No import/require; frontend has its own axios | Eliminates 14 C/H + 20 M/L and axios-driven form-data/follow-redirects production paths |
| `mailtrap` | No import; email provider uses nodemailer Ethereal SMTP | Eliminates mailtrap carrier and nodemailer/axios mailtrap paths |
| `multer-gridfs-storage` | No import; `multer.memoryStorage()` in upload middleware; constitution says GridFS is not current | Eliminates duplicate multer/mongodb paths |
| `gridfs-stream` | No import; same memory/Cloudinary path | Legacy cleanup; no advisory entry |
| `morgan` | No import; pino is used for logging | Eliminates 3 M/L and morgan/on-headers path |
| `moment` | No import; date-fns is used | Eliminates 1 M/L |
| `cors` | No import; custom `credentialsMiddleware` implements CORS from env; `config/cors-options.js` dead | Removes duplicate CORS dependency; verify origins/preflight |
| `node-cache` | No import | Cleanup |
| `cron-parser` | No import | Cleanup |
| `node-cron` | No import | Eliminates node-cron carrier and uuid node-cron path |
| `resend` | No import; email uses nodemailer | Eliminates resend/svix/uuid paths |
| `@faker-js/faker` | No import; no seed-script use found | Eliminates 1 C/H |
| `@babel/plugin-syntax-import-meta` | No import; no Babel config/build file found | MEDIUM; verify build/toolchain before removal |

`swagger-jsdoc` is used, `bull` is used by `services/email/email.queue.js`, `cookie-parser` is used in `app.js`, `uuid` is used by `model/User.js` and the request-id middleware, `jsonwebtoken` is used in auth, `express-validator` is used in validation, `multer` is used in upload middleware, and `nodemailer` is used by the Ethereal provider. These must be fixed by parent upgrade, not removal.

**Proposed batches (recommendations only; not approved changes):**

| Batch | Scope | Why this order | Compatibility risk | Verification gate |
|---|---|---|---|---|
| 0. Baseline | Record preflight/hashes/audit JSON/clean tree | Established | None | Confirm clean tree/hashes before change |
| 1. Remove confirmed unused/legacy | `server`, `archiver`, `axios`, `mailtrap`, `multer-gridfs-storage`, `gridfs-stream`, `morgan`, `moment`, `cors`, `node-cache`, `cron-parser`, `node-cron`, `resend`, `@faker-js/faker`, investigate `@babel/plugin-syntax-import-meta` | Independent of upgrades; largest clusters | Low if truly unused; MEDIUM for Babel plugin; verify no dynamic import/CLI | Audit re-run, unit/integration, build/typecheck, lint, lockfile diff, smoke uploads/email/logging/CORS/queues |
| 2. Safe patch/minor for used paths | `express` 4.22.3, `body-parser` 1.20.9, `cookie-parser` 1.4.7, `jsonwebtoken` 9.0.3/jws 3.2.3 review, `express-validator` 7.3.2, `swagger-jsdoc` 6.3.0, frontend `next` 15.5.29, `zod` 4.6.7, `js-cookie` 3.0.8, `axios` 1.22.0, `next-intl` 4.9.2 minimal or 4.17.3 latest | Used runtime fixes without largest migrations | Low–medium; JWT/Next still need tests | Unit/integration/build/lint/smoke, audit re-run; no behavior claims without tests |
| 3. Major migrations with spikes | `multer` 2.5.0, `nodemailer` 10.6.7, `uuid` 11.1.1 minimal or 14.0.3 latest, `mongoose` 9.13.6 if needed for mongodb 7.10.0, `bcrypt` 6.0.0 or bcryptjs evaluation, `jsonwebtoken`/jws override only if needed | Used production paths with major/native risk | High; upload/email/auth/token/native/build compatibility | Dedicated branch/release candidate; full suites; hash/token/upload/email tests; rollback; no silent auth/email behavior changes |
| 4. Frontend lint/test toolchain | Align `eslint-config-next` 15.5.4→15.5.29 and `eslint` 9.39.4→9.39.5 as a set; add Vitest 4.1.12/jsdom/`@vitejs/plugin-react`/Testing Library/jest-dom; add test scripts; investigate `@hookform/devtools`/`@tailwindcss/typography` without downgrading to 4.2.0/0.5.4 | Addresses A-03/A-04 and, after verification, resolves many dev-only advisories | Medium; new dev deps require constitution amendment; React 19/Next 15/Vitest 4 compatibility | `npm run lint` exit 0, all 32 frontend tests, build, audit re-run, coverage report; no skips/weakened assertions |
| 5. Special investigations / reviewed overrides | bcrypt/tar/rimraf/node-pre-gyp strategy; transitive lodash override/replacement; JWT/bcrypt overrides; tar acceptance; reject/investigate `swagger-jsdoc@1.2.1`, `bull@1.1.3`, `server@0.0.3`, `@hookform/devtools@4.2.0`, `@tailwindcss/typography@0.5.4` | Not blanket upgrades; downgrade/wrong-parent/build-time decisions | High for JWT/bcrypt; low for documentation | Isolated branch, override rationale, lockfile diff, targeted tests, security review; no production auth/email changes without approval |

**Compatibility risks to preserve:** major changes for `multer`, `nodemailer`, `uuid`, `mongoose`/mongodb, `bcrypt`/tar, and JWT/jws; Mongoose 9 may be required to reach mongodb 7.10.0; the `server`/`swagger-jsdoc`/`bull` fix suggestions are downgrades/wrong parents and are not safe defaults; `@hookform/devtools@4.2.0` and `@tailwindcss/typography@0.5.4` are downgrades from installed 4.4.0/0.5.19; `tar` has 22 C/H but sits behind `bcrypt > @mapbox/node-pre-gyp`; `cross-spawn`/`handlebars` are high-severity but their parents are unused. No `fixAvailable: false` entries were observed; `true` does not mean a safe direct upgrade. Proposed versions are review candidates, not approved.

**C-14 status:** OPEN / DEFERRED. B01, B02, B03, B04, and B05 are remediated and statically reviewed for production dependency changes; the frontend/backend lockfile deltas are applied, including the handlebars ^4.7.7 direct dependency and its 5-entry additions, B03’s 14 unused backend dependency removals and 121 removed lockfile entries, B04’s four frontend range upgrades (axios 1.22.0, zod 4.6.7, js-cookie 3.0.8, next-intl 4.17.3), and B05’s seven backend range upgrades (express 4.22.3, body-parser 1.20.9, cookie-parser 1.4.7, jsonwebtoken 9.0.3, express-validator 7.3.2, swagger-jsdoc 6.3.0, mongoose 8.24.15), but final runtime and dependency-audit verification remains pending at W3 Task 6. C-14 is not closed or verified.

### 3.1 W1 Task 4 B02 — Implemented / Remediated (2026-12-15)

- **Task ID**: W1 Task 4 — B02 implementation.
- **Decision**: B02 is remediated and statically reviewed: the unused "server" dependency remains removed, and handlebars is now a direct runtime dependency at ^4.7.7, resolved at 4.7.10. W1 Task 4 remains **in progress, not complete**. All runtime quality gates and final dependency audits are deferred to W3 Task 6. C-14 remains open; A-03 remains open/unverified. No runtime test or audit verified the remediation; no vulnerability-closure claim is made.
- **Preflight**: branch `001-auth-session-starter`; HEAD `90e70fb018d6b5c187680afa355776c203ab3510`; worktree clean before edits; remote working branch matched local; `main` and `backup/wip-20260401-145039` unchanged at `63a7725e66d4ebac6532329ee587e9e2a9b6970d`; disk space C: 577M free / D: 3.9G free; `backend/package.json` name is `server`; pre-B02 dependencies count 43; direct dependency `"server": "^1.0.39"`; lock root name `server`.
- **Static usage evidence**: The only quoted `"server"` matches in backend were in `backend/package.json` (dependency entry, package root name, and the app script `"server": "nodemon index.js | pino-pretty"`) and `backend/package-lock.json`. No `from "server"`, `require("server")`, `require.resolve("server")`, `import("server")`, dynamic `require(...)`/`import(...)`, or `"server/..."` subpath references were found. The script named `"server"` is the backend app entry (`nodemon index.js | pino-pretty`), not a dependency reference. The package root name is `"server"` and remains unchanged; the direct dependency entry `"server": "^1.0.39"` was the only removed entry.
- **Manifest change**: Removed only `"server": "^1.0.39"` from `backend/package.json` dependencies; dependencies count 43 → 42. Package root name remains `server`; lock root name remains `server`.
- **Handlebars remediation (2026-12-16)**: Added only `"handlebars": "^4.7.7"` to `backend/package.json` dependencies; dependencies count 42 → 43. Lockfile regeneration added exactly five entries: `node_modules/handlebars@4.7.10`, `neo-async@2.6.2`, `source-map@0.6.1`, `uglify-js@3.19.3`, and `wordwrap@1.0.0`; no removals, version changes, or common-path metadata changes. Root dependencies 42 → 43 with only handlebars added. Root name remains `server`; `server` and `hbs` remain absent. Static re-scan: 190 files, 558 specifiers, 0 removed-by-B02 hits, 0 undeclared non-B02 hits, 0 dynamic/computed specifiers; the one handlebars import is now a declared direct dependency. Runtime behavior remains unverified; final W3 Task 6 gates apply.
- **Lockfile delta**: 111 package entries removed, 0 added/version changes; root dependencies 43 → 42 with only `"server"` removed. Two metadata-only `dev: true` flags were added for `asap@2.0.6` and `dezalgo@1.0.4`; versions/resolutions unchanged. Removed paths include `node_modules/server` and its nested tree; `hbs`/`handlebars`/pug trees; `socket.io`/`engine.io`/`engine.io-parser`/`ws`/`base64id`/`@socket.io/component-emitter`/`socket.io-adapter`/`socket.io-parser`; `csurf`/`csrf` and nested deps; `express-session` and nested cookie/cookie-signature/debug/ms; `method-override` and nested debug/ms; `serve-favicon`/`serve-index`; `compression`/`compressible`/`connect-redis`; `upload-files-express`/`formidable`/`uid-safe`; `response-time`/`random-bytes`; `path-parse`/`resolve`/`thenify`; and other transitive paths reachable only through the removed `server` tree. `cross-spawn@7.0.3` is retained by the remaining graph. All other backend direct dependencies remain at their prior versions. No unrelated direct dependency changes or unexplained churn were found.
- **Compatibility uncertainty**: The lockfile is consistent after removal and now declares handlebars at ^4.7.7/4.7.10, but no runtime test or audit verified either the removal or the remediation. Final runtime and dependency-audit verification remains pending at W3 Task 6. No compatibility behavior is claimed.
- **Static review**: `git diff --check` clean; full diff and staged file list reviewed; only `backend/package.json`, `backend/package-lock.json`, `defect-log.md`, and `checkpoint-log.md` changed; no app source, tests, scripts, or unrelated dependencies changed; no quality gate or dependency audit was run.
- **Checks deliberately not run**: no `npm audit`, lint, ESLint, backend/frontend tests, builds, type-checks, smoke tests, or application/package scripts; no ordinary install, `npm ci`, update, lifecycle script, or lockfile generation outside the intended backend package.
- **Roadmap/checkpoint status**: W1 Task 4 remains **in progress, not complete**; C-14 remains **open**; A-03 remains **open/unverified**. No other dependency batch or roadmap stage started.
- **Commit/push**: this checkpoint is part of the W1 Task 4 B02 handlebars remediation commit; the final commit hash, branch, and push result are reported in that response. Do not amend or rewrite prior commits; do not force-push. `main` and `backup/wip-20260401-145039` remain at their prior tips.
- **Next**: Wait for the user’s next instruction. Do not start another B02 batch, any CTO stage, W3 Task 5, or W3 Task 6.

### 3.2 W1 Task 4 B03 — Backend Unused/Legacy Removals (2026-12-16)

- **Task ID**: W1 Task 4 — B03 backend unused/legacy removals.
- **Decision**: Removed 14 confirmed-unused backend direct dependencies: `@babel/plugin-syntax-import-meta`, `@faker-js/faker`, `archiver`, `axios`, `cors`, `cron-parser`, `gridfs-stream`, `mailtrap`, `moment`, `morgan`, `multer-gridfs-storage`, `node-cache`, `node-cron`, and `resend`. No direct, script, string-configured, or required-peer usage was found. W1 Task 4 remains **in progress, not complete**. C-14 remains open; A-03 remains open/unverified. Runtime, audit, lint, and build gates remain deferred to W3 Task 6. No runtime test or audit verified the removal; no vulnerability-closure claim is made.
- **Preflight**: branch `001-auth-session-starter`; HEAD `232ff5e5d4f96033348d74fe420bd6f61555828a`; worktree clean before edits; remote working branch matched local; `main` and `backup/wip-20260401-145039` unchanged at `63a7725e66d4ebac6532329ee587e9e2a9b6970d`; C: free space before npm was 1.7G (>= 500MB); `backend/package.json` name is `server`; pre-remediation dependencies count 43; lock root name `server`.
- **Static analysis**: 190 tracked backend files scanned (174 `.js`, 10 `.json` excluding `package-lock`, 6 `.hbs`). For all 14 candidates there were **0 bare import/require/export/dynamic-import/require.resolve hits** and **0 exact quoted string hits outside `package.json`**. `mailtrap` provider code uses nodemailer with Mailtrap SMTP, not the mailtrap package; `config/cors-options.js` is dead and `credentialsMiddleware` implements CORS; `resend` hits are endpoint/comment names, not the package; no Babel/build config exists, so `@babel/plugin-syntax-import-meta` is safe to remove. Lockfile peer audit: **0 required missing peers** after removal; 35 optional missing peers remain, which are optional and not blockers.
- **Manifest change**: Removed only the 14 listed direct dependencies; dependencies count 43 → 29. Package root name remains `server`; `handlebars ^4.7.7` remains; `server` and `hbs` remain absent. Post-edit `backend/package.json` SHA-256: `5b57f47a3c7d3d437156579d88e0c2c0806c9a671da11ea17a3ed483e543676e`.
- **Lockfile delta**: Regenerated with `npm install --package-lock-only --ignore-scripts --no-audit` from `backend/`. Removed 121 package entries, added 0, version changes 0. Root dependencies 43 → 29 with only the 14 direct removals. Field-level diff: `nodemailer`’s `"peer": true` flag was removed because `mailtrap` (its peer) is gone, while nodemailer remains `7.0.13`; 36 remaining entries gained `"dev": true` metadata only because their prod-only paths were removed. No version, resolved, or integrity changes. Removed trees include the `@babel/*` syntax/core/generator/traverse tree, `@faker-js/faker`, `archiver`/`archiver-utils`/`lazystream`/`zip-stream`/`buffer-crc32`/`crc32-stream`/`fast-sha256`, `axios`, `cors`, `cron-parser`, `gridfs-stream`, `mailtrap`/`postal-mime`/`svix`/`standardwebhooks`, `moment`, `morgan`/`on-headers`, `multer-gridfs-storage`, `node-cache`, `node-cron`, and `resend`. `cross-spawn` was retained in B02 but is removed here because `archiver` was its remaining user; this is expected. No unexplained churn. Post-regeneration working `backend/package-lock.json` SHA-256: `9c88d5c90cc33bda015c82b257a8a84703f84a4c83397f409b08eca11448781b`.
- **Post-lockfile static/phantom verification**: Re-ran the full scan: 190 files, 558 literal specifiers, all from `.js`; 0 non-literal/computed `require`/`import` specifiers; 0 `require.resolve` occurrences. Classes: 393 project-local relative/path, 137 declared direct dependency, 28 Node built-in, 0 removed-by-B03 hits, 0 undeclared non-B03 hits. The one `handlebars` import is still a declared direct dependency. All 7 scripts use only declared devDependencies or the Node built-in.
- **Compatibility/runtime uncertainty**: The lockfile is consistent and the static scan is clean, but no runtime test or audit verified the removal. Final runtime and dependency-audit verification remains pending at W3 Task 6. No compatibility behavior is claimed.
- **Static review**: `git diff --check` clean; full diff and staged file list reviewed; only `backend/package.json`, `backend/package-lock.json`, `defect-log.md`, and `checkpoint-log.md` changed; no app source, tests, scripts, or unrelated dependencies changed. Root/frontend hashes remained `frontend/package.json d54dd20c009fee0cb8fda489e9a27bb5f55e2cf8f91d1225469230366d7b42d5`, `frontend/package-lock.json a823af77e83a80b48ec8265eb27d5f5eb799af7d91b98d20be9996e2380e7593`, root `package.json 9c1f519e7a087b80f8b4c0918c6d801883625b10edd4200c6ed2cc6a95185025`, and root `package-lock.json e2d7c92551072ee8e505f24b85c64a23de92ede976950de86c0bfa5030abb344`; `backend/node_modules` mtime was unchanged at `1775228088`, so it was not materialized or updated.
- **Checks deliberately not run**: no `npm audit`, lint, ESLint, backend/frontend tests, builds, type-checks, smoke tests, or application/package scripts; no ordinary install, `npm ci`, update, lifecycle script, or lockfile generation outside the intended backend package; no cache cleanup or unrelated file deletion.
- **Roadmap/checkpoint status**: W1 Task 4 remains **in progress, not complete**; C-14 remains **open**; A-03 remains **open/unverified**. No other dependency batch or roadmap stage started.
- **Commit/push**: this checkpoint is part of the W1 Task 4 B03 removal commit; the final commit hash, branch, and push result are reported in that response. Do not amend or rewrite prior commits; do not force-push. `main` and `backup/wip-20260401-145039` remain at their prior tips.
- **Next**: Wait for the user’s next instruction. Do not start another B03 batch, any CTO stage, W3 Task 5, or W3 Task 6.

### 3.3 W1 Task 4 B04 — Frontend Dependency Updates (2026-12-16)

- **Task ID**: W1 Task 4 — B04 frontend dependency updates.
- **Decision**: Upgraded four frontend production ranges: `axios ^1.12.2 → ^1.22.0` (resolved `1.22.0`), `zod ^4.1.12 → ^4.6.7` (resolved `4.6.7`), `js-cookie ^3.0.5 → ^3.0.8` (resolved `3.0.8`), and `next-intl ^4.8.3 → ^4.9.2` (resolved `4.17.3`, the latest 4.x selected by the range). `js-cookie` has **0 call sites** in tracked frontend source/config; it remains a direct dependency because frontend unused-removal is outside B04 scope. No backend/root package changes. W1 Task 4 remains **in progress, not complete**; C-14 remains open; A-03 remains open/unverified; A-04 test/tooling pre-existing undeclared imports remain reserved for W3 Task 5. Runtime, audit, lint, and build gates remain deferred to W3 Task 6. No runtime test or audit verified the upgrades; no vulnerability-closure claim is made.
- **Preflight**: branch `001-auth-session-starter`; HEAD `c52fa9977c09ce50b71b8e2d6f3dd6bbe9d45f34`; worktree clean before edits; remote working branch matched local; `main` and `backup/wip-20260401-145039` unchanged at `63a7725e66d4ebac6532329ee587e9e2a9b6970d`; C: free space before npm was 1.5G (>= 500MB); `frontend/package.json` name is `heisen-core-client`; pre-manifest dependencies count 26, devDependencies 14; lock root name `heisen-core-client`.
- **Static analysis**: 239 tracked frontend files scanned (138 `.jsx`, 92 `.js`, 6 `.json` excluding `package-lock`, 3 `.mjs`). **922 literal specifiers**, 0 non-literal/computed `require`/`import` specifiers, 0 `require.resolve` occurrences. **0 REMOVED-BY-B04 hits** and **0 B04-introduced undeclared hits**. There are 63 undeclared hits from six pre-existing test/tooling packages: `vitest` (38), `@testing-library/react` (19), `@testing-library/jest-dom` (2), `@vitejs/plugin-react` (2), `@eslint/js` (1), and `vite-tsconfig-paths` (1). These are pre-existing A-04/tooling issues, not introduced by B04; the test runner/testing-library scope is explicitly reserved for W3 Task 5, and `@eslint/js` is pre-existing lint tooling. They are recorded separately and were not fixed in B04. Axios call sites in `src/services/api/client/base-client.js` use `axios.create`, request/response interceptors, instance methods, and plain `axios.post` for refresh; tests mock axios and do not exercise a real runtime. Zod call sites in `src/lib/validations/auth-schemas.js` use standard `z.object`/`z.string`/`z.number`/`z.array`/`z.refine`/`optional`/`default` APIs; the `.errors` hits are React Hook Form `formState.errors`, not ZodError `.errors`, and there are no ZodError `.issues` call sites. `@hookform/resolvers` 5.2.2 peer-depends only on `react-hook-form ^7.55.0`, not zod; no required peer is missing. `next-intl` is used through `useTranslations`, `NextIntlClientProvider`, `useLocale`, and `getRequestConfig`; `js-cookie` has 0 hits.
- **Manifest change**: Updated only the four listed ranges; dependencies count remains 26, devDependencies remains 14. Root name remains `heisen-core-client`; backend/root hashes were unchanged. Post-edit `frontend/package.json` SHA-256: `e1cd07c9467f4f6b31fb906cacbe507f10060464ed02c7be2d9308f3429faf9e`.
- **Lockfile delta**: Regenerated with `npm install --package-lock-only --ignore-scripts --no-audit` from `frontend/`. Added 11 entries, removed 7, versioned 41. Root dependencies changed only the four ranges. Added packages are the `@eloqnt/*` next-intl/use-intl 4.17.3 tree (`@eloqnt/config`, `extractor`, `format-json`, `format-po`, `icu-minify`, `messages`, `po-parser`, `swc-plugin-extractor`) plus `agent-base`/`https-proxy-agent` via `follow-redirects` 1.16.3. Removed packages are the old next-intl/use-intl tree (`icu-minify`, `next-intl-swc-plugin-extractor`, `po-parser`, `@formatjs/bigdecimal`, `@formatjs/ecma402-abstract`, `@parcel/watcher-win32-ia32`) and `proxy-from-env`. Versioned packages include `next-intl` 4.8.3→4.17.3, `use-intl` 4.8.3→4.16.2, `axios` 1.14.0→1.22.0, `zod` 4.3.6→4.6.7, `js-cookie` 3.0.5→3.0.8, `@swc/core` 1.15.21→1.16.31, `@parcel/watcher` 2.5.6→2.6.0, and related platform/@swc/types/picomatch entries. Non-version field diffs (22) are explained: next-intl/use-intl peer changes replace optional TypeScript with optional `@types/react`; js-cookie 3.0.8 removes its `engines.node` field; `debug`/`ms` dev flags are removed; `typescript` is dev/devOptional metadata; axios/form-data/@formatjs/@parcel/watcher/next-intl/use-intl dependency ranges move with their versions. No unexplained churn. Post-regeneration working `frontend/package-lock.json` SHA-256: `72df42cdd78808242938ad5cc01ca17ba5ee1dee86042a599f849049bdb0e2d2`.
- **Post-lockfile static/phantom verification**: Re-ran the full scan: 239 files, 922 literal specifiers, 0 dynamic/non-literal lines, 0 REMOVED-BY-B04 hits, 0 B04-introduced undeclared hits. The 63 undeclared hits are the six pre-existing A-04/tooling packages listed above; they were not introduced by B04 and were not fixed. Package-lock peer audit: **0 required missing peers**; 135 optional missing peers remain, mostly optional `@types/react`/`@types/react-dom`, which are not blockers. All scripts use declared devDependencies or the Node built-in.
- **Compatibility/runtime uncertainty**: The lockfile is consistent and the static scan is clean for B04-introduced changes, but no runtime test or audit verified the upgrades. Final runtime and dependency-audit verification remains pending at W3 Task 6. No compatibility behavior is claimed.
- **Static review**: `git diff --check` clean; full diff and staged file list reviewed; only `frontend/package.json`, `frontend/package-lock.json`, `defect-log.md`, and `checkpoint-log.md` changed; no app source, tests, scripts, backend/root package files, or unrelated dependencies changed. Root/backend hashes remained `backend/package.json 5b57f47a3c7d3d437156579d88e0c2c0806c9a671da11ea17a3ed483e543676e`, `backend/package-lock.json 9c88d5c90cc33bda015c82b257a8a84703f84a4c83397f409b08eca11448781b`, root `package.json 9c1f519e7a087b80f8b4c0918c6d801883625b10edd4200c6ed2cc6a95185025`, and root `package-lock.json e2d7c92551072ee8e505f24b85c64a23de92ede976950de86c0bfa5030abb344`; `frontend/node_modules` mtime was unchanged at `1775228218`, so it was not materialized or updated.
- **Checks deliberately not run**: no `npm audit`, lint, ESLint, backend/frontend tests, builds, type-checks, smoke tests, or application/package scripts; no ordinary install, `npm ci`, update, lifecycle script, or lockfile generation outside the intended frontend package; no cache cleanup or unrelated file deletion.
- **Roadmap/checkpoint status**: W1 Task 4 remains **in progress, not complete**; C-14 remains **open**; A-03 remains **open/unverified**; A-04 remains **open/unverified** with its pre-existing test/tooling imports reserved for W3 Task 5. No other dependency batch or roadmap stage started.
- **Commit/push**: this checkpoint is part of the W1 Task 4 B04 frontend update commit; the final commit hash, branch, and push result are reported in that response. Do not amend or rewrite prior commits; do not force-push. `main` and `backup/wip-20260401-145039` remain at their prior tips.
- **Next**: Wait for the user’s next instruction. Do not start another B04 batch, any CTO stage, W3 Task 5, or W3 Task 6.

### 3.4 W1 Task 4 B05 — Backend Dependency Updates (2026-12-16)

- **Task ID**: W1 Task 4 — B05 backend dependency updates.
- **Decision**: Upgraded seven backend production ranges: `express ^4.18.2 → ^4.22.3` (resolved `4.22.3`), `body-parser ^1.20.2 → ^1.20.9` (resolved `1.20.9`), `cookie-parser ^1.4.6 → ^1.4.7` (resolved `1.4.7`), `jsonwebtoken ^9.0.2 → ^9.0.3` (resolved `9.0.3`), `express-validator ^7.1.0 → ^7.3.2` (resolved `7.3.2`), `swagger-jsdoc ^6.2.8 → ^6.3.0` (resolved `6.3.0`), and `mongoose ^8.0.1 → ^8.24.15` (resolved `8.24.15`). Retained current-major versions with documented blockers: `multer 1.4.4` (latest 1.x; 2.x major would require null-prototype `req.body`/downstream analysis), `nodemailer 7.0.13` (latest 7.x; 10.x major deferred), `uuid 9.0.1` (latest 9.x; 11/14 major deferred), and `bcrypt 5.1.1` (latest 5.x; 6.0.0 native/tar risk deferred). Mongoose 9 is deferred because `model/User.js:154` uses the callback middleware `UserSchema.pre("save", function (next) {`, which Mongoose 9 removed; staying on 8.24.15/mongodb 6.20.0 avoids a source rewrite. This is the final W1 Task 4 batch. W1 Task 4 is marked **Implemented & statically verified for B01–B05 production dependency changes; runtime, lint, test, build, and dependency-audit verification deferred to W3 Task 6**. C-14 remains open; A-03 remains open/unverified; A-04 remains open/unverified with its pre-existing test/tooling imports reserved for W3 Task 5; major-version migrations remain deferred/blocked. No runtime test or audit verified the upgrades; no vulnerability-closure claim is made.
- **Preflight**: branch `001-auth-session-starter`; HEAD `7d4c994efac395148405bfe95900e9506feb324e`; worktree clean before edits; remote working branch matched local; `main` and `backup/wip-20260401-145039` unchanged at `63a7725e66d4ebac6532329ee587e9e2a9b6970d`; C: free space before npm was 1.3G (>= 500MB); `backend/package.json` name is `server`; pre-manifest dependencies count 29; lock root name `server`; runtime Node is v24.12.0-compatible per the task.
- **Static analysis**: 190 tracked backend files scanned (174 `.js`, 10 `.json` excluding `package-lock`, 6 `.hbs`). **558 literal specifiers**, 0 non-literal/computed `require`/`import` specifiers, 0 `require.resolve` occurrences. **0 REMOVED-BY-B05 hits** and **0 undeclared non-B05 hits**. Call sites inspected: `app.js` uses `express`, `bodyParserMiddleware`, and `cookieParser()`; `middleware/core/body-parser-middleware.js` uses `bodyParser.json({limit:"30mb"})` and `bodyParser.urlencoded({..., extended:true})`; `middleware/auth/authTokenMiddleware.js` and `services/auth/token-service.js` use `jwt.sign`/`jwt.verify`/`jwt.decode` and `TokenExpiredError`/`JsonWebTokenError`; `validators/auth-validators.js`, `user-validators.js`, `validation-helpers.js`, and `middleware/validation/validation-middleware.js` use `body`/`check` chains and `validationResult`; `docs/swagger/index.js` uses `swaggerJsdoc(options)` and `swaggerUi`; `model/User.js:154` uses the callback pre-save middleware; `model/RefreshToken.js` and `config/connect-db.js` use standard Mongoose schemas/models/`mongoose.connect`. `jsonwebtoken 9.0.3` declares `jws ^4.0.1`, so the resolved `jws 4.0.1`/`jwa 2.0.1` are its declared dependencies, not an unexplained jump; `jws 3.2.3` is not compatible with jsonwebtoken 9.0.3. `mongoose 8.24.15` resolves `mongodb 6.20.0`, `bson 6.10.4`, and `sift 17.1.3`, all within the 8.x line. `swagger-jsdoc 6.3.0` requires Node >=20 and uses `@apidevtools/swagger-parser 12.1.0`/glob 11.1.0, compatible with v24.12.0. Package-lock peer audit: **0 required missing peers**; 35 optional missing peers remain, which are optional and not blockers.
- **Manifest change**: Updated only the seven listed ranges; dependencies count remains 29. Root name remains `server`; `multer`, `nodemailer`, `uuid`, and `bcrypt` ranges remain unchanged. Post-edit `backend/package.json` SHA-256: `3d84477e2777211689c016c9b6d149874633a8f937b9ccdf4ead95395e0425ab`.
- **Lockfile delta**: Regenerated with `npm install --package-lock-only --ignore-scripts --no-audit` from `backend/`. Added 25 entries, removed 9, versioned 37. Root dependencies changed only the seven ranges. Added packages are transitive of the upgraded Express/body-parser/cookie-parser/JSON Web Token/validator/swagger/mongoose trees (`cookie 0.7.2`, `ajv`/`ajv-draft-04`/`fast-uri`/`fast-deep-equal`/`json-schema-traverse` for swagger parsing, `glob` 11/minimatch 10/minipass/foreground-child/jackspeak/path-scurry/isexe/shebang-*/which for swagger-jsdoc 6.3.0, `@isaacs/cliui`, `lru-cache`, `package-json-from-dist`, `require-from-string`, `cross-spawn` 7.1.2, and swagger-jsdoc nested balanced-match/brace-expansion/minimatch/minipass). Removed packages are the old swagger-parser 10/z-schema/@jsdevtools/ono/lodash.get/lodash.isequal trees. Versioned packages include `express` 4.19.2→4.22.3, `body-parser` 1.20.2→1.20.9, `cookie-parser` 1.4.6→1.4.7, `jsonwebtoken` 9.0.2→9.0.3, `express-validator` 7.1.0→7.3.2, `swagger-jsdoc` 6.2.8→6.3.0, `mongoose` 8.0.1→8.24.15, `mongodb` 6.2.0→6.20.0, `bson` 6.2.0→6.10.4, `jws` 3.2.2→4.0.1, `jwa` 1.4.1→2.0.1, `cookie` 0.4.1→0.7.2, `qs` 6.11.0→6.16.3, `validator` 13.12.0→13.15.35, and related Express/finalhandler/send/serve-static/http-errors/raw-body/encodeurl/path-to-regexp/kareem/mquery/sift/mongodb-connection-string-url entries. Non-version field diffs (99) are npm metadata normalization for moved entries (license/funding/engines/bin/deprecated) plus dependency-range moves; no version/integrity unexplained functional churn. Post-regeneration working `backend/package-lock.json` SHA-256: `5c5fd07746970f15ec10d0d2139a117d9e7a92cd9d5c361cb3f6e96c14e8d9df`.
- **Post-lockfile static/phantom verification**: Re-ran the full scan: 190 files, 558 literal specifiers, 0 dynamic/non-literal lines, 0 REMOVED-BY-B05 hits, 0 undeclared non-B05 hits. Package-lock peer audit: **0 required missing peers**; 35 optional missing peers remain, which are optional and not blockers. All scripts use declared devDependencies or the Node built-in.
- **Compatibility/runtime uncertainty**: The lockfile is consistent and the static scan is clean, but no runtime test or audit verified the upgrades. Final runtime and dependency-audit verification remains pending at W3 Task 6. No compatibility behavior is claimed.
- **Static review**: `git diff --check` clean; full diff and staged file list reviewed; only `backend/package.json`, `backend/package-lock.json`, `defect-log.md`, and `checkpoint-log.md` changed; no app source, tests, scripts, frontend/root package files, or unrelated dependencies changed. Frontend/root hashes remained `frontend/package.json e1cd07c9467f4f6b31fb906cacbe507f10060464ed02c7be2d9308f3429faf9e`, `frontend/package-lock.json 72df42cdd78808242938ad5cc01ca17ba5ee1dee86042a599f849049bdb0e2d2`, root `package.json 9c1f519e7a087b80f8b4c0918c6d801883625b10edd4200c6ed2cc6a95185025`, and root `package-lock.json e2d7c92551072ee8e505f24b85c64a23de92ede976950de86c0bfa5030abb344`; `backend/node_modules` mtime was unchanged at `1775228088`, so it was not materialized or updated.
- **Checks deliberately not run**: no `npm audit`, lint, ESLint, backend/frontend tests, builds, type-checks, smoke tests, or application/package scripts; no ordinary install, `npm ci`, update, lifecycle script, or lockfile generation outside the intended backend package; no cache cleanup or unrelated file deletion.
- **Roadmap/checkpoint status**: This is the final W1 Task 4 batch. W1 Task 4 is marked **Implemented & statically verified for B01–B05 production dependency changes; runtime, lint, test, build, and dependency-audit verification deferred to W3 Task 6**. C-14 remains **open**; A-03 remains **open/unverified**; A-04 remains **open/unverified** with its pre-existing test/tooling imports reserved for W3 Task 5. Major-version migrations (`multer 2.x`, `nodemailer 10.x`, `uuid 11/14`, `mongoose 9`, `bcrypt 6`) remain deferred/blocked by the recorded file:line/API constraints. No other dependency batch or roadmap stage started.
- **Commit/push**: this checkpoint is part of the W1 Task 4 B05 backend update commit; the final commit hash, branch, and push result are reported in that response. Do not amend or rewrite prior commits; do not force-push. `main` and `backup/wip-20260401-145039` remain at their prior tips.
- **Next**: Stop at the W1 Task 4 → W2 Stage 1 boundary. Do not start W2 Stage 1/C-01, any CTO stage, W3 Task 5, or W3 Task 6.

### 4. Required Task 2A facts preserved

- Backend full: 67 package entries / 212 unique advisories; backend production: 57 / 184.
- Frontend full: 30 / 115; frontend production: 12 / 90.
- Combined package entries: 97 full / 69 production.
- Cross-root unique advisory union: 267 full / 242 production.
- Production unique Critical/High: 144 (13 Critical, 131 High).
- The earlier 7 Critical / 34 High figure refers to package-entry counts, not unique advisories.
- Task 2A was read-only; lockfiles were reported unchanged; C-14 is still open. No dependency is labeled fixed.
- Task 2A proposed versions and `fixAvailable` suggestions are recommendations to review, not approved changes.

### 5. Unresolved mappings, C-21 conflict, and user-approved stage scope

**C-21 conflict — unresolved; do not close, rename, or overwrite C-21.**

1. **CTO finding as reported in Phase 0:** a middleware auth re-export points to a missing module, with related dead-code/dependency observations. This is the task brief's characterization of C-21.
2. **Conflicting artifact entry:** the defect-log's C-21 row currently reads “No test for email send failures” (Medium-Low, Open/deferred), which is an email/SMTP test-gap finding, not the middleware re-export.

**Code evidence for the missing re-export:** `backend/middleware/auth/index.js:3` exports `verifyToken` from `./auth.js`; `backend/middleware/auth/auth.js` does not exist. `backend/middleware/index.js:2` re-exports `./auth/index.js`, but no source imports `middleware/index.js`, so the broken re-export is dead/latent. `backend/middleware/auth/index.js` exports `authTokenMiddleware` from `./authTokenMiddleware.js` and `verifyToken` from `./auth.js`.

**Decision:** preserve both pieces of evidence. If the CTO report is the source of truth, C-21 is the middleware re-export and the artifact row is mislabeled; if the artifact is the source of truth, the middleware re-export is a new finding. A new finding ID (for example, DEF-014 or C-24) or a documented source-of-truth correction requires user approval. Keep C-21 open/deferred. Keep A-02 as its own 2FA/SMTP test finding unless the user approves a source-of-truth correction. The email-send-failure test gap and the missing middleware module are not the same issue.

**Stage definitions are user-approved.** The exact approved scope and order for W2 Stages 1–3 are recorded below. They are not proposed/pending review. C-14 is a finding-continuity cross-reference in Stage 1; C-14 dependency remediation is assigned to W1 Task 4 and must not be duplicated in Stage 1. C-21's mapping remains unresolved; A-02 remains separate.

| Stage | User-approved scope | Findings in scope |
|---|---|---|
| W2 Stage 1 | 1. C-01: Password-reset and email-change URL security. 2. C-02/C-03/A-01: Atomic refresh-token rotation, account-state checks, and token-version enforcement. 3. C-04/C-05: Secure logout and fail-closed token revocation. 4. C-06–C-09: Input sanitization, credential logging, request-size limits, Content-Type handling, and operator-key protection. 5. C-14/C-21: Dependency and dead-code finding continuity, with the conflicting C-21 mapping explicitly reconciled as unresolved pending user approval (C-14 remediation is W1 Task 4, not duplicated here). 6. C-15: CI/CD and operational safeguards. Implementation remains subject to separate user approval. 7. A-05: Refresh-cookie path security. | C-01, C-02, C-03, C-04, C-05, C-06, C-07, C-08, C-09, C-14 (continuity/reference only), C-15, C-21 (mapping unresolved), A-01, A-05 (refresh-cookie path; distinct from C-03 tokenVersion enforcement). C-11 is not a primary Stage 1 assignment; its primary is W2 Stage 2 item 3, with a W2 Stage 1 item 2 cross-reference only for token-version/session-related context. |
| W2 Stage 2 | 1. Centralized authorization policy. 2. 2FA account-state enforcement at completion (inactive/unverified) with a fresh pre-issuance reload, implemented for that scope only; no deactivation/reactivation flow; token-version enforcement covered by C-03/A-01. 3. Logout-all and session revocation. 4. Per-account OTP limits and brute-force protection. 5. Email worker and queue reliability. 6. Redis graceful shutdown and health/readiness checks. 7. API error-contract and route-method standardization. 8. Database field corrections and dead-code cleanup. 9. Documentation accuracy and coverage reporting. | C-11 (item 3, primary), C-12 (item 8, primary), C-13 (pending — no approved mapping), C-16 (pending — no approved mapping), C-17 (pending — no approved mapping), C-18 (pending — no approved mapping), C-19 (item 7), C-20 (pending — no approved mapping), C-22 (item 7), C-23 (item 1, primary). |
| W2 Stage 3 | 1. Redis and MongoDB high availability. 2. Connection pooling and load testing. 3. Cache and session scalability. 4. Observability, metrics, tracing, logging, and alerts. 5. SLOs and production monitoring. 6. Advanced authentication: TOTP and WebAuthn. 7. Device and session management. 8. Architecture boundary refinement and ADRs. | C-10 (item 3, cache/session scalability) |

C-14 is the only confirmed finding whose remediation is primarily assigned to W1 Task 4; C-14 assessment/documentation is W1 Task 2A/2B. C-12 is assigned primarily to W2 Stage 2 item 8 (database field corrections and dead-code cleanup), not W1 Task 4. C-11 is restored to the logout-all/tokenVersion finding, with W2 Stage 2 item 3 primary and W2 Stage 1 item 2 cross-reference only for token-version enforcement context; it is not a CSRF/session-fixation finding. A-03 is assigned to W1 Task 3 for configuration and W3 Task 6 for lint execution/verification. A-04 is assigned to W3 Task 5 for test-infrastructure preparation and W3 Task 6 for test execution. A-02 remains W3 Task 6 (final gate/test isolation) and separate from C-21. C-23 is informational — open policy/scope decision, assigned primarily to W2 Stage 2 item 1. C-13, C-16, C-17, C-18, and C-20 are explicitly pending because no approved mapping is supported by the user-approved stage list or audit evidence. These mappings do not add, skip, merge, or reorder the required task/stage order. C-21's identity/mapping remains unresolved; its Stage 1 entry is continuity/reconciliation only, not remediation.

### 6. Traceability matrix: C-01–C-23 and A-01–A-05

Status legend: “Open/deferred” means not implemented and not closed. “Assessment complete” means only the Task 2A analysis was done; remediation is not. “Pending” means no approved mapping is supported by the user-approved stage list or audit evidence; it is not a proposed mapping. Stage definitions are user-approved in §5. C-21’s identity/mapping remains unresolved. C-14 is the only confirmed finding whose remediation is primarily assigned to W1 Task 4.

| ID | Finding | Baseline status / severity | Assigned workstream / task / stage | Implementation status | Verification evidence | Remaining risk |
|---|---|---|---|---|---|---|
| C-01 | Password-reset/email-change links built from request Origin/Referer/Host; no configurable base URL | Confirmed / Critical | W2 Stage 1 (item 1) | Implemented (C-01 only); static review complete; final verification pending | `backend/config/trusted-urls.js` validates `FRONTEND_URL` as an http(s) origin/root and fails closed on missing/invalid values; `backend/controllers/auth/password-reset.controller.js` no longer passes `Origin`/`Referer`; `backend/use-cases/auth/forgot-password.use-case.js` builds `/reset-password?token=&id=` from the trusted origin before persisting the token and returns 500 `RESET_URL_CONFIGURATION_INVALID` on failure; `backend/controllers/user/email-change.controller.js` no longer builds `apiBaseUrl` from `req.protocol`/`req.get('host')`; `backend/use-cases/user/request-email-change.use-case.js` builds `/api/v1/user/email/confirm/:token` from the trusted origin before persisting the pending token and returns 500 `EMAIL_CHANGE_URL_CONFIGURATION_INVALID` on failure; `backend/use-cases/user/confirm-email-change.use-case.js` builds all `/login?reason=` redirects from the trusted origin and throws/500 before mutating on invalid config. Tests: `backend/__tests__/unit/trusted-urls.test.js`, updated `backend/__tests__/unit/forgot-password.use-case.test.js`, `backend/__tests__/integration/auth-forgot-password.test.js` (F5–F7), and `backend/__tests__/integration/user-email-change.test.js` (I.4–I.5, J.4). `FRONTEND_URL` is the existing documented value; no new environment variable or dependency. Email-change links use the frontend origin plus `/api/v1/...` through the existing `/api/:path*` rewrite. Runtime/lint/test/build/audit gates remain reserved for W3 Task 6; no tests were run for this change. | Open/deferred; C-01 remains open pending W3 Task 6 final verification; deployment must set a valid public `FRONTEND_URL` and retain the frontend `/api/:path*` rewrite; no request-derived origin remains in link generation; auth/token/email semantics unchanged |
| C-02 | No refresh-token reuse-detection atomicity/revocation test; production returns 500 on reuse (login path) | Confirmed / High | W2 Stage 1 (item 2) | Implemented (static review complete); final verification pending | Atomic conditional consumption, fail-closed replacement, and version/account-state checks; tests in `backend/__tests__/unit/token-service.test.js`, `backend/__tests__/integration/auth-refresh.test.js` (C6–C11), `backend/__tests__/integration/user-security.test.js` (E.4), and `backend/__tests__/integration/password-reset-revocation.test.js`; tests added but not run; CTO index; `backend/services/auth/token-service.js` reuse/revocation logic; index records the login-path 500 | Open/pending final verification; atomicity/lease/transaction and parallel-refresh/crash tests added but not run; runtime and migration/backfill status unverified |
| C-03 | Protected access/refresh paths do not enforce the authoritative current account state and persisted tokenVersion | Confirmed / High | W2 Stage 1 (item 2) | TokenVersion enforcement implemented (static review complete); final verification pending; 2FA login completion now applies the same ACCOUNT_DEACTIVATED/ACCOUNT_NOT_VERIFIED checks and reloads the authoritative user immediately before token issuance (verify-2fa.use-case.js), with access/refresh enforcement unchanged | TokenVersion enforcement: `authTokenMiddleware` loads the current user and rejects missing/malformed/stale/inactive/unverified versions; `refreshAccessToken` re-reads the account/version after consuming the old token and rejects before replacement; tests in `backend/__tests__/unit/authTokenMiddleware.test.js`, `backend/__tests__/integration/auth-refresh.test.js` (C8–C11), and `backend/__tests__/integration/user-security.test.js` (E.4); tests added but not run | Open/pending final verification; tokenVersion enforcement/integration tests added but not run; runtime and migration/backfill status unverified |
| C-04 | Logout returns 200 despite revocation failure; controller clears cookie before revocation is confirmed | Confirmed / High | W2 Stage 1 (item 3) | Implemented (static review complete); final verification pending | Original audit attachment Heisen-Core-CTO-Review.md §J C-04 and Phase 0 report; baseline `backend/use-cases/auth/logout.use-case.js` swallowed errors and returned 200, and `backend/controllers/auth/logout.controller.js` cleared the cookie before revocation was confirmed. Implemented: use case atomically revokes the refresh token, distinguishes already-revoked from unknown tokens, blacklists the access JTI without swallowing failures, and returns 401/503 on failure; controller clears the cookie only after a successful result. Tests in `backend/__tests__/unit/logout.use-case.test.js` and `backend/__tests__/integration/auth-logout.test.js` (D4); tests added but not run; runtime verification pending | Open/pending final verification; logout now confirms refresh/access revocation and clears the cookie only after success; failure returns 401/503 and leaves the cookie; tests added but not run; runtime verification pending |
| C-05 | Redis revocation-check failures can fail open because isTokenRevoked catches the Redis error and returns false | Confirmed / High | W2 Stage 1 (item 3) | Implemented (static review complete); final verification pending | Baseline `backend/services/auth/token-service.js` caught the Redis error in `isTokenRevoked` and returned false. Implemented: `isTokenRevoked` rethrows Redis errors, and `authTokenMiddleware` catches them and returns 503 `AUTH_REVOCATION_CHECK_UNAVAILABLE` without calling next; access tokens without a JTI are rejected. Tests in `backend/__tests__/unit/token-service.test.js`, `backend/__tests__/unit/authTokenMiddleware.test.js` (Case 19/20), and `backend/__tests__/integration/auth-logout.test.js` (D5); tests added but not run; runtime Redis outage verification pending | Open/pending final verification; Redis outages/timeouts now fail closed with 503 and no bypass; tests added but not run; runtime Redis outage verification pending |
| C-06 | User input sanitization with password/token preservation and operator-key protection | Confirmed / High (conditional) | W2 Stage 1 (item 4) | Implemented (static review complete); final verification pending | Baseline sanitize middleware ran before body parsing and logged original/sanitized values; no operator-key guard. Implemented: sanitizer runs after body parsing and preserves password/token fields exactly; sanitization audit logs path/risk only; operator-key middleware uses constant-time header comparison, fails closed on missing config (503), missing key (401), wrong key (403), and is mounted at `/api/v1/admin`; no values logged. Tests: `backend/__tests__/unit/sanitize-middleware.test.js`, `backend/__tests__/unit/operator-key-middleware.test.js`; tests added but not run; runtime verification pending | Open/pending final verification; sanitizer/guard implemented and unit-tested but not runtime-verified; no operator route existed in the tree before the `/api/v1/admin` mount, so end-to-end operator authorization is pending W3; password/token preservation and log-redaction tests are unexecuted |
| C-07 | Excessive 30 MB JSON body limit and missing safe 413 handling | Confirmed / High | W2 Stage 1 (item 4) | Implemented (static review complete); final verification pending | Baseline `bodyParser.json({ limit: "30mb" })` and URL-encoded limit inherited 30 MB; error handler returned 500 for body-parser errors. Implemented: JSON/form limit is 1 MiB; Multer retains its independent 5 MB file limit; error handler maps `entity.too.large` to 413 `PAYLOAD_TOO_LARGE`, malformed JSON to 400 `INVALID_JSON`, and unsupported encoding to 415 `UNSUPPORTED_MEDIA_TYPE`. Tests: `backend/__tests__/integration/body-size-and-content-type.test.js`, `backend/__tests__/integration/user-profile.test.js` H.4; tests added but not run; runtime verification pending | Open/pending final verification; 1 MiB limit and 413/400/415 mapping implemented; multipart 5 MB limit preserved and H.4 added but unexecuted; runtime body-limit/upload verification pending |
| C-08 | API Content-Type/response negotiation can return HTML for Accept: text/html and lacks JSON 415/400 handling | Confirmed / Medium | W2 Stage 1 (item 4) | Implemented (static review complete); final verification pending | Baseline content negotiation set `text/html` for API routes based on Accept, and unsupported/missing body media types were not consistently rejected. Implemented: `/api/v1/*` responses force JSON regardless of Accept; new `apiJsonContentTypeMiddleware` allows JSON/form/multipart, rejects unsupported media types with bodies and missing media types with bodies using 415 `UNSUPPORTED_MEDIA_TYPE`, and allows bodyless requests; malformed JSON maps to 400 `INVALID_JSON`; non-API routes retain negotiation. Tests: `backend/__tests__/unit/content-type-negotiation.test.js`, `backend/__tests__/unit/api-json-content-type-middleware.test.js`, `backend/__tests__/integration/body-size-and-content-type.test.js`; tests added but not run; runtime verification pending | Open/pending final verification; JSON-forced API negotiation and 415/400 handling implemented; runtime/bodyless/multipart integration verification pending; non-HTML routes untouched |
| C-09 | Sensitive data in logs (passwords, tokens, cookies, email addresses, sensitive query/header values) | Confirmed / Medium-High | W2 Stage 1 (item 4) | Implemented (static review complete); final verification pending | Baseline sanitization audit logged original/sanitized values; logging/user-activity middleware logged full URLs/emails; error handler logged raw `err` and URL. Implemented: central Pino logMethod hook redacts sensitive keys/values and emails; sanitization audit logs path/risk only; logging/user-activity URLs are query-redacted and user emails replaced; error handler logs redacted errors/URLs and never raw request bodies. Tests: `backend/__tests__/unit/redact-log.test.js`, `backend/__tests__/unit/sanitize-middleware.test.js`, `backend/__tests__/unit/logging-middleware.test.js`, `backend/__tests__/unit/error-handler-middleware.test.js`; tests added but not run; runtime verification pending | Open/pending final verification; central redaction and specific log fixes implemented; runtime log-capture/verification pending; use-case logs that still contain email keys are covered by the logger hook in production but are not asserted in existing unit mocks |
| C-10 | HTTP caching headers may permit sensitive response caching | Confirmed / High-Medium | W2 Stage 3 (item 3) | Not implemented | CTO index; response headers/cache configuration | Open/deferred; no-store/private headers and response tests required |
| C-11 | logout-all.use-case.js increments tokenVersion and revokes refresh-token documents, but authTokenMiddleware.js does not consult tokenVersion, so access tokens may remain valid until their 15-minute expiry | Confirmed / Medium | W2 Stage 2 (item 3) primary; W2 Stage 1 (item 2) cross-reference only for token-version enforcement context | Not implemented; primary Stage 2 item 3; no duplicate Stage 1 implementation | backend/use-cases/auth/logout-all.use-case.js:28-32 increments tokenVersion and :34-38 revokes RefreshToken documents; backend/middleware/auth/authTokenMiddleware.js verifies JWT and JTI blacklist but never reads tokenVersion | Open/deferred; access tokens may remain valid until 15-minute expiry; tokenVersion enforcement/integration tests required; no duplicate Stage 1 implementation |
| C-12 | Email-change refresh-token field correction: RefreshToken.deleteMany({ userId: user._id }) does not match the RefreshToken.user reference | Confirmed / Low | W2 Stage 2 (item 8) primary | Not implemented; no code fix applied | backend/use-cases/user/confirm-email-change.use-case.js:48 uses { userId: user._id }; backend/model/RefreshToken.js schema uses user (ObjectId ref "User"), so the delete matches no documents | Open/deferred; field mismatch leaves refresh tokens unexpired/unrevoked on email change; no code fix applied |
| C-13 | Environment/secret validation: validate-env.js checks required secret presence but does not validate secret strength/format or rotation | Confirmed / Medium | Open — assignment pending; no approved stage mapping established | Not implemented; assignment pending | backend/config/validate-env.js:6-10 requires ACCESS_TOKEN_SECRET/REFRESH_TOKEN_SECRET but only checks presence; no strength/format/rotation check | Open/deferred; assignment pending; environment/secret validation gap; do not silently remap |
| C-14 | Dependency audit: package-entry/unique-advisory counts and proposed remediation plan | Confirmed / High | W1 Task 2 (assessment/documentation) + W1 Task 4 (B01/B02/B03/B04/B05 remediation); W2 Stage 1 cross-reference | Assessment complete; W1 Task 4 B01–B05 remediation applied and statically reviewed for production dependency changes only; static review only; vulnerability closure, runtime compatibility, and final full/production audits remain unverified; final audit pending | Task 2A counts (67/212, 57/184, 30/115, 12/90; 97/69; 267/242; 144 C/H); B01 frontend lockfile delta of 24 entries; B02 backend lockfile delta of 111 removals with two metadata-only dev flags, then handlebars ^4.7.7 direct addition and 5 lockfile entries (handlebars 4.7.10, neo-async, source-map, uglify-js, wordwrap); direct dependency "server" removed; B03 removed 14 confirmed-unused backend direct dependencies (43 → 29) and 121 lockfile entries (0 additions/version changes); B04 upgraded axios 1.14.0→1.22.0, zod 4.3.6→4.6.7, js-cookie 3.0.5→3.0.8, next-intl 4.8.3→4.17.3 (use-intl 4.8.3→4.16.2), with 11 additions/7 removals/41 versioned entries; B05 upgraded express 4.19.2→4.22.3, body-parser 1.20.2→1.20.9, cookie-parser 1.4.6→1.4.7, jsonwebtoken 9.0.2→9.0.3, express-validator 7.1.0→7.3.2, swagger-jsdoc 6.2.8→6.3.0, mongoose 8.0.1→8.24.15, with 25 additions/9 removals/37 versioned entries; 0 B01–B05-introduced phantom/undeclared hits; six pre-existing A-04/tooling undeclared imports remain reserved for W3 Task 5; major-version migrations retained with blockers; @swc/helpers optional peer; runtime compatibility unverified | Open/deferred; C-14 remains open pending W3 Task 6 final audit; B01–B05 lockfiles applied; B02 handlebars remediated; B03 unused backend dependencies removed; B04 frontend upgrades applied; B05 backend upgrades applied; no runtime/audit verification or vulnerability-closure claim |
| C-15 | No CI/CD, containerization, graceful Redis/Bull shutdown | Confirmed / High (operational) | W2 Stage 1 (item 6) | Redis graceful shutdown added; CI/CD, containerization/manifests, monitoring/backups not implemented | CTO index; `backend/index.js` HTTP/Mongo shutdown omitted Redis; `backend/config/redis.js` singleton; no `.github/workflows`, Dockerfile/compose/manifests; Bull package present but no queue instance | Open/deferred; operational; Redis close applied; CI/CD/containers/monitoring/backups remain external/not implemented; W3 Task 6 unrun |
| C-16 | No API rate limiting on expensive endpoints (conditional) | Confirmed / Medium-Low (conditional) | Explicitly pending — no approved mapping supported by the Stage 2 list or audit evidence | Not implemented; pending assignment | CTO index; expensive endpoints | Open/deferred; pending mapping; conditional; endpoint-specific limits and tests required |
| C-17 | No request validation/limits on some routes (conditional) | Confirmed / Low-Medium (conditional) | Explicitly pending — no approved mapping supported by the Stage 2 list or audit evidence | Not implemented; pending assignment | CTO index; route validation/limits | Open/deferred; pending mapping; conditional; validation/limits and tests required |
| C-18 | Frontend forgot-password success message uses dangerouslySetInnerHTML with translated content interpolating the user email without sanitization, creating an XSS risk | Confirmed / Low | Open — assignment pending; no approved stage mapping established | Not implemented; assignment pending | frontend/src/features/auth/components/forgot-password/success-message.jsx:20 uses dangerouslySetInnerHTML with t("success.message", { email }); no sanitization evident | Open/deferred; assignment pending; XSS risk; do not silently remap |
| C-19 | No CORS origin allowlist tests | Confirmed / Medium | W2 Stage 2 (item 7) | Not implemented | CTO index; CORS middleware/config | Open/deferred; allowlist tests and negative cases required |
| C-20 | Frontend login uses the returnTo query parameter directly in router.push without same-origin/allowlist validation, creating a potential open-redirect risk | Confirmed / Low (Potential/Open) | Open — assignment pending; no approved stage mapping established | Not implemented; assignment pending | frontend/src/features/auth/hooks/useLogin.js:32,45 reads returnTo from searchParams and calls router.push(returnTo) without allowlist/same-origin validation | Open/deferred; assignment pending; potential open redirect; do not silently remap |
| C-21 | MAPPING CONFLICT: CTO review records dead/broken modules and unused dependencies, including the middleware auth re-export to missing ./auth.js and dead barrel; Spec Kit .specify/memory/constitution.md records no test for email send failures. These are different descriptions/claims. | Confirmed / Medium-Low (unresolved mapping; CTO dead/broken module re-export and email test gap are not reconciled) | W2 Stage 1 (item 5) continuity/reconciliation only; identity/mapping unresolved | Not implemented; mapping unresolved; no code change | CTO attachment ... §J C-21; .specify/memory/constitution.md C-21 row; `backend/middleware/auth/index.js:3` → missing `./auth.js`; `backend/middleware/index.js:2` → dead barrel; no source imports `middleware/index.js` | Open/deferred; do not close/rename/overwrite/reassign; source-of-truth correction or new finding ID (DEF-014/C-24) needs approval; A-02 remains separate |
| C-22 | No test for 404/error envelope | Confirmed / Medium | W2 Stage 2 (item 7) | Not implemented | CTO index; 404/error-handler behavior | Open/deferred; 404/envelope tests required |
| C-23 | Informational — centralized self-resource authorization policy implemented; no current IDOR/BOLA exploit established | Informational / No current exploit established | W2 Stage 2 (item 1) primary | Self-resource policy module/middleware implemented; bearer-protected self routes wired; tests added but not run | CTO index; no IDOR/BOLA exploit established; `backend/middleware/auth/authorization-policy.js` and `authorize.js`; user/logout-all routes; User/RefreshToken schemas have no role/permission/owner-target fields | Open/pending W3; policy implemented for current self-only bearer routes; no RBAC/new roles/admin endpoints; future admin/multi-user routes must register an action and use explicit-owner policy; tests unrun; no exploit established |
| A-01 | Change-password increments tokenVersion but middleware does not enforce; refresh docs not explicitly revoked | Confirmed / High (Partial/Open; current pre-save hook exists) | W2 Stage 1 (item 2) | Implemented (static review complete); final verification pending | Password-change pre-save single increment, refresh-token revocation after save, reset-password single increment via hook, and middleware enforcement; tests in `backend/__tests__/integration/user-security.test.js` (E.4) and `backend/__tests__/integration/password-reset-revocation.test.js`; tests added but not run; CTO index; change-password use case/tokenVersion; refresh-token revocation | Open/pending final verification; tokenVersion enforcement, refresh revocation, and E.4/password-reset tests added but not run; runtime verification pending. No deactivation/reactivation flow was added; A-01 remains open/pending final verification. |
| A-02 | 2FA login integration returns 500 instead of 200; SMTP credentials rejected | Confirmed / Medium (Open/test isolation) | W3 Task 6 (final gate/test isolation) | Not implemented; not re-run in this documentation follow-up | CTO index; 2FA integration test/SMTP failure; final gate required | Open/test isolation; exact root cause unresolved; do not change production email/auth semantics without approval |
| A-03 | Frontend lint crashes in eslint-config-next flat config | Confirmed / Medium (Open/tooling) | W1 Task 3 (configuration) + W3 Task 6 (lint execution/verification) | Configuration implemented; lint execution deferred | CTO index; direct React Hooks 6.1.1 duplicate config removed; Next-bundled React Hooks 5.2.0 remains via next/core-web-vitals; lint script targets frontend/src | Open/unverified; W1 Task 3 configuration implemented and statically reviewed; W3 Task 6 must execute/verify lint; no runtime confirmation |
| A-04 | Frontend tests unexecutable: no runner/devDeps/test script | Confirmed / Medium (Open/tooling) | W3 Task 5 (test-infrastructure preparation) + W3 Task 6 (test execution) | Not implemented | CTO index; no runner binaries/test script; `vitest.config.js` and 32 test files exist | Open/tooling; W3 Task 5 must prepare the suite without weakening assertions; W3 Task 6 must execute/verify |
| A-05 | Refresh cookie path `/`; page-route middleware false negative | Confirmed / Medium (implemented; `cookie-service.js` path `/api/v1/auth`) | W2 Stage 1 (item 7; refresh-cookie path; distinct from C-03 tokenVersion enforcement) | Cookie path retained at `/api/v1/auth`; frontend hotfix removes page auth redirects from `middleware.js` and adds same-origin returnTo handling in `ProtectedGuard`/`PublicGuard`; no cookie/marker/backend/token/Next-version change | CTO index; `backend/services/auth/cookie-service.js`; `frontend/src/middleware.js`; `frontend/src/features/auth/components/auth-bootstrap.jsx`; `frontend/src/features/auth/components/guards/protected-guard.jsx`; `frontend/src/features/auth/components/guards/public-guard.jsx`; `frontend/src/app/(protected)/layout.jsx`; `frontend/src/app/(auth)/layout.jsx`; `frontend/src/app/layout.jsx` | Open/pending W3; exact `/api/v1/auth/refresh` still omits logout cookie, so `/api/v1/auth` remains the narrowest common prefix; residual scope includes `/api/v1/auth/*`; no frontend test runner installed, so manual regression cases are documented; C-20 remains open in `useLogin.js` and was not broadened/silently resolved |

Coverage: C-01–C-23 and A-01–A-05 are all represented. No finding is closed. C-11 is restored to the logout-all/tokenVersion finding, primarily W2 Stage 2 item 3, with W2 Stage 1 item 2 cross-reference only. C-12 is primarily W2 Stage 2 item 8, not W1 Task 4. C-23 is informational — open policy/scope decision, primarily W2 Stage 2 item 1. C-14 is the only confirmed finding whose remediation is primarily assigned to W1 Task 4. C-13, C-16, C-17, C-18, and C-20 are explicitly pending. A-03 is W1 Task 3 configuration plus W3 Task 6 lint execution/verification; A-04 is W3 Task 5 test-infrastructure preparation plus W3 Task 6 test execution. C-21 is explicitly unresolved and not conflated with A-02. Stage definitions are user-approved; C-21 identity/mapping remains the one unresolved assignment. A-02 remains separate.

---

## 7. Task 2 documentation follow-up — approved stage scope correction (2026-12-15)

This follow-up is documentation-only and is not a new W1/W2/W3 task. It corrects the canonical roadmap created by Task 2B commit `83f6e30f6830936f9c2247aebb82715a42bc8ffb` without rewriting that commit.

- W2 Stage 1–3 scope is now recorded as user-approved, not proposed/pending review.
- C-14 dependency remediation is assigned to W1 Task 4 and is not duplicated in Stage 1; C-14 remains a Stage 1 finding-continuity cross-reference. C-14 is the only confirmed finding whose remediation is primarily W1 Task 4.
- C-11 is primarily W2 Stage 2 item 3 (logout-all/session revocation); W2 Stage 1 item 2 is a cross-reference only for token-version/session-related context. The finding description is restored to logout-all/tokenVersion, not CSRF/session-fixation. C-11 is not a primary Stage 1 item 1 assignment.
- C-12 is primarily W2 Stage 2 item 8 (database field corrections and dead-code cleanup); it is not W1 Task 4. The finding is the RefreshToken.deleteMany({ userId: user._id }) vs RefreshToken.user field mismatch; no code fix applied.
- C-23 is informational — open policy/scope decision, primarily W2 Stage 2 item 1 (centralized authorization policy). No current IDOR/BOLA exploit is established; no RBAC design is invented; C-23 is not resolved.
- C-13, C-16, C-17, C-18, and C-20 are explicitly pending because no approved mapping is supported by the stage list or audit evidence.
- A-03 is W1 Task 3 configuration plus W3 Task 6 lint execution/verification; A-04 is W3 Task 5 test-infrastructure preparation plus W3 Task 6 test execution; A-02 remains W3 Task 6 and separate from C-21.
- C-21 remains unresolved; both descriptions are preserved. No C-21 dependency-remediation subset is assigned to W1 Task 4.
- The 2026-12-15 follow-up commit is the prior correction commit; the Task 2C commit is the previous correction commit; the Task 2D commit is the current correction commit and is complete only after review and push.

No finding is closed. C-14 remains open. B01–B05 remediation is complete for production dependency changes: B02 handlebars was remediated as a direct dependency; B03 removed 14 confirmed-unused backend direct dependencies and 121 lockfile entries; B04 upgraded axios, zod, js-cookie, and next-intl; B05 upgraded express, body-parser, cookie-parser, jsonwebtoken, express-validator, swagger-jsdoc, and mongoose to their highest safe current-major versions while retaining multer, nodemailer, uuid, and bcrypt with documented major-version blockers. W1 Task 4 is implemented and statically verified for those production dependency changes; runtime, lint, test, build, and dependency-audit verification remain pending at W3 Task 6. A-04’s pre-existing test/tooling undeclared imports and major-version migrations remain open/blocked/reserved as recorded.

---

## 8. C-14/C-21 reconciliation evidence (2026-12-16)

### C-14 dependency continuity

- **W1 Task 2A (read-only assessment)**: recorded backend full 67 package entries / 212 unique advisories (6 Critical/32 High/19 Moderate/10 Low; 9/105/83/15 advisory levels), backend production 57 / 184, frontend full 30 / 115, frontend production 12 / 90, combined 97/69, cross-root union 267/242, and production unique Critical/High 144 (13/131). It was read-only: no repo changes, lockfiles unchanged, and C-14 remained open. Package-entry counts are not unique-advisory counts; the historical 7 Critical/34 High package-entry figure is distinct from advisory-level counts.
- **W1 Task 4 B01–B05 checkpoints**:
  - B01: 24-entry frontend lockfile delta; eight `@next/swc-*` platform entries after correction; `@swc/helpers` peer optional; `next`/`eslint-config-next` 15.5.29 and `eslint` 9.39.5 locked. B01 was initially blocked on lockfile-delta classification, then implemented and statically reviewed.
  - B02: removed the unused `server` dependency (111 lockfile entries removed, two metadata-only `dev: true` flags); added `handlebars ^4.7.7`, resolving 4.7.10, with exactly five added lockfile entries (`handlebars`, `neo-async`, `source-map`, `uglify-js`, `wordwrap`); `server`/`hbs` remain absent.
  - B03: removed 14 confirmed-unused backend direct dependencies (43 → 29) and 121 lockfile entries, with 0 additions/version changes; `nodemailer` peer metadata was adjusted when `mailtrap` was removed.
  - B04: upgraded frontend `axios ^1.22.0`, `zod ^4.6.7`, `js-cookie ^3.0.8`, and `next-intl ^4.9.2` (resolved 4.17.3; use-intl 4.16.2), with 11 additions, 7 removals, and 41 versioned entries; `js-cookie` remains a direct dependency because frontend unused-removal is outside B04 scope.
  - B05: upgraded seven backend production ranges (`express ^4.22.3`, `body-parser ^1.20.9`, `cookie-parser ^1.4.7`, `jsonwebtoken ^9.0.3`, `express-validator ^7.3.2`, `swagger-jsdoc ^6.3.0`, `mongoose ^8.24.15`) with 25 additions, 9 removals, and 37 versioned entries; retained `multer`, `nodemailer`, `uuid`, and `bcrypt` with documented major-version blockers. Mongoose 9 is deferred because `model/User.js:154` uses a callback pre-save middleware that Mongoose 9 removed.
- **Current static manifest/lockfile check**: `backend/package.json` contains `handlebars ^4.7.7`, `express ^4.22.3`, `body-parser ^1.20.9`, `cookie-parser ^1.4.7`, `jsonwebtoken ^9.0.3`, `express-validator ^7.3.2`, `swagger-jsdoc ^6.3.0`, and `mongoose ^8.24.15`; the backend lock resolves `handlebars@4.7.10` and `express@4.22.3`. `frontend/package.json` contains `axios ^1.22.0`, `zod ^4.6.7`, `js-cookie ^3.0.8`, `next-intl ^4.9.2`, `next 15.5.29`, `eslint ^9.39.5`, and `eslint-config-next 15.5.29`. The `multer` manifest range is `^1.4.4-lts.1` while the backend lock resolves `1.4.4`; B05 records the retained 1.4.4/major-version blocker. No `npm audit`, install, lockfile generation, or dependency command was run for this reconciliation.
- **C-14 status**: remains **Open / pending final verification**. B01–B05 are applied and statically reviewed for production dependency changes; static review only. Vulnerability closure, runtime compatibility, and final full/production audits remain unverified. No dependency is labeled fixed and no vulnerability-closure claim is made. C-14 is the only confirmed finding whose remediation is primarily W1 Task 4; W2 Stage 1 item 5 is continuity/reference only, not duplicated remediation.

### C-21 evidence conflict

- **CTO review attachment**: `C:/Users/Walter White/AppData/Local/hermes/attachments/Heisen-Core-CTO-Review.md`. Its §J C-21 row is “Dead/broken modules and unused dependencies,” severity LOW-MEDIUM, with evidence `middleware/auth/index.js` (nonexistent `auth.js`) and unused dependencies (`archiver`, `gridfs-stream`, `multer-gridfs-storage`, `node-cache`, `moment`, `mailtrap`, `resend`, `cron-parser`, `node-cron`, `@faker-js/faker`, `server`, etc.). The “Unusual/abandoned items” section also records the dead `middleware/auth/index.js` re-export and unused dependencies. This is a code-hygiene/dead-code and dependency-bloat finding, not an email test gap.
- **Code evidence**: `backend/middleware/auth/index.js:3` exports `verifyToken` from `./auth.js`; `backend/middleware/auth/auth.js` is missing. `backend/middleware/index.js:2` re-exports `./auth/index.js`. No source imports `middleware/index.js`; `verifyToken` has no other import in tracked backend code. The missing export is therefore latent/dead unless the barrel is consumed; the barrel is not exercised by any found import.
- **Spec Kit artifact**: `.specify/memory/constitution.md` line 407 records C-21 as “No test for email send failures” (Medium-Low, Open/deferred). Current tracked tests do cover some email send-failure paths: `backend/__tests__/unit/forgot-password.use-case.test.js:215` (success when the reset email fails), `backend/__tests__/unit/resend-verification.use-case.test.js:162` (`EMAIL_DISPATCH_FAILED` when the verification email fails), and `backend/__tests__/unit/reset-password.use-case.test.js:430` (success when the reset-success email fails). These are not a single general email-send-failure matrix, and they do not cover the CTO dead re-export. The “No test” artifact entry is at best stale/overbroad; it is not evidence that the CTO re-export is C-21.
- **Reconciliation**: the two descriptions are not equivalent and cannot be resolved as the same finding from the available artifacts. If the CTO report is the source of truth, C-21 is the dead/broken module/unused-dependency finding and the Spec Kit email row is mislabeled/stale. If the Spec Kit artifact is the source of truth, the missing `verifyToken` re-export is a separate/new finding. Do not choose, rename, close, or reassign C-21. C-21 remains **Open/deferred / unresolved**; a source-of-truth correction or new finding ID (DEF-014/C-24) requires user approval.
- **A-02 separation**: A-02 remains the 2FA login integration 500/SMTP-credentials finding, separate from both C-21 descriptions.
- **C-14/C-21 boundary**: C-14 is the dependency audit/remediation record. CTO C-21 also lists unused dependencies, but its dead re-export is code hygiene and its email-test artifact is a different test-coverage claim. Do not merge C-21 into C-14 or assign C-21 dependency remediation to W1 Task 4.

### Static checks and limits

- No application code, package manifests, lockfiles, tests, or tooling changed for this documentation-only reconciliation. Static inspection covered the CTO attachment, `defect-log.md`, `checkpoint-log.md`, `.specify/memory/constitution.md`, `backend/middleware/auth/index.js`, `backend/middleware/index.js`, and the cited test locations.
- No `npm` commands, audits, tests, lint/ESLint, builds, type-checks, smoke tests, or package/application scripts were run. `git diff --check` is the only check run; no vulnerability-closure or runtime claim is made.
- This section is part of the atomic C-14/C-21 documentation commit; the final commit hash and push result are reported in the checkpoint log/response. Preserve the C-06/C-07 mapping erratum and all historical entries; do not amend prior commits.

---

## 9. C-15 CI/CD and operational remediation (2026-12-16)

### Evidence reviewed

- CTO attachment `C:/Users/Walter White/AppData/Local/hermes/attachments/Heisen-Core-CTO-Review.md`: §J C-15 and “Reliability” record that graceful shutdown closes HTTP and Mongo but **not Redis or the Bull queue**; §M records no CI/CD, Dockerfile/compose/manifests, monitoring/backups, or CI gates. C-15’s row 284/matrix row 565 preserved the original “no assets found” evidence.
- Repository inspection: no `.github/workflows`, Dockerfile, compose/manifests, CI pipeline, or deploy script. `backend/index.js` `gracefulShutdown` closed the HTTP server and Mongo only. `backend/config/redis.js` exports a single `ioredis` singleton with `lazyConnect: true`. `backend/package.json` includes `bull ^4.16.5`, but no Bull queue is instantiated or used; the queue-based shutdown component is therefore absent, not merely unclosed. Health checks already cover Mongo and Redis (`backend/controllers/health/health.controller.js`).

### Repository change

- `backend/index.js`: import the existing Redis singleton; add `closeRedis()`, which calls `redis.quit()` only for a connected/connecting client, disconnects an inactive client, and falls back to `redis.disconnect()` with a logged warning if the quit fails. `gracefulShutdown` now closes the HTTP server, then Redis, then Mongo, and exits 0/1 as before. This is the clearly supported repository change for the “graceful Redis/Bull shutdown” portion of C-15.
- No Bull queue exists, so there is no Bull instance to close. If a queue is added later, its queue/worker must be closed before Redis/Mongo; this is documented as an external/future action, not claimed as implemented.
- No CI workflow was added. A workflow that runs `npm test`, lint/ESLint, builds, type-checks, smoke tests, audits, or package/application scripts would automatically execute prohibited quality gates on push; those gates remain reserved for W3 Task 6. No manual CI dispatch was performed.
- No Dockerfile/compose/manifests/deployment changes, monitoring/backups/metrics, or log-pipeline changes were made; those are external/infrastructure decisions and outside the safe repository-supported scope.

### Status, verification, and push inspection

- C-15 remains **Open/deferred / pending verification**. Redis graceful shutdown is implemented and statically reviewed; CI/CD, containerization/manifests, monitoring/backups, Bull queue initialization/closure, and W3 Task 6 runtime/test/lint/build/type-check/audit gates remain unverified or not implemented. C-15 is not closed or fixed.
- `git diff --check` clean. No prohibited commands were run. Static inspection covered the CTO attachment, `backend/index.js`, `backend/config/redis.js`, `backend/config/connect-db.js`, `backend/controllers/health/health.controller.js`, `backend/package.json`, and the CI/container absence checks.
- Push-trigger inspection: there is no `.github/workflows` or CI configuration in the repository, so pushing to `001-auth-session-starter` does not automatically execute a GitHub Actions job. If a workflow is added later, its jobs/triggers must be re-inspected before pushing; no workflow was suppressed, bypassed, or manually dispatched.
- This section is part of the atomic C-15 documentation/commit; the final commit hash, push result, final HEAD, and worktree status are reported in the checkpoint log/response. Preserve the C-06/C-07 erratum and all historical entries; do not amend prior commits.

---

## 10. A-05 refresh-cookie path remediation (2026-12-16)

### Evidence reviewed

- A-05 row 297/matrix row 578 recorded the current `cookie-service.js` path as `/` and identified `/api/v1/auth/refresh` as the intended scope. The old comment claimed the browser only sends the refresh cookie when calling the refresh endpoint, but the logout and logout-all routes also consume `req.cookies.refresh_token`.
- `backend/app.js:96` mounts `authRoutes` at `/api/v1/auth`. `backend/routes/auth/auth-routes.js:76-78` defines `/logout`, `/logout-all`, and `/refresh` under that mount.
- Cookie set/clear sites: login and verify-2fa call `setRefreshTokenCookie`; refresh calls `clearCookie` on failure and `setRefreshTokenCookie` on rotation; logout and logout-all call `clearCookie` after successful revocation. All four routes are under `/api/v1/auth`.
- Frontend paths: `frontend/src/lib/config/api-config.js` defaults to `http://localhost:4000/api/v1`; axios uses `withCredentials: true`; `auth-bootstrap.jsx` calls `${BASE_URL}/auth/refresh` with `credentials: "include"`; `useUserProfile.js` calls `${BASE_URL}/auth/logout` with `credentials: "include"`. `frontend/next.config.mjs` rewrites `/api/:path*` to `${apiUrl}/api/:path*`, preserving the `/api/v1/auth` prefix.
- Exact `/api/v1/auth/refresh` would be sent only to refresh; it would not be sent to `/api/v1/auth/logout` or `/api/v1/auth/logout-all`, breaking the existing logout cookie-dependent flows. `/api/v1/auth` is the narrowest common route prefix that preserves both required flows.

### Repository change

- `backend/services/auth/cookie-service.js`: added `AUTH_COOKIE_PATH = "/api/v1/auth"` and `buildAuthCookieOptions()`. `AUTH_COOKIE_DEFAULTS`, `clearCookie`, and `setRefreshTokenCookie` now use the shared path and security attributes (`httpOnly`, `Secure` by environment, `SameSite=Lax`, optional `COOKIE_DOMAIN`). `setRefreshTokenCookie` still omits `maxAge` for session cookies and uses the 30-day persistent value when `rememberMe` is true; `setCookie` retains its 7-day default. No cookie attribute was weakened and no endpoint/logout semantics changed.
- Tests: `backend/__tests__/unit/cookie-service.test.js` now expects `/api/v1/auth` for `setCookie`, `clearCookie`, and `setRefreshTokenCookie`, and adds D6 proving refresh set and clear share the path. `backend/__tests__/integration/auth-logout.test.js` D4 updates the cookie-jar lookup to `/api/v1/auth`; new D6 exercises login-set → agent refresh → agent logout and verifies set/refresh/clear paths, security attributes, and that the jar scopes the cookie away from `/api/v1/health`.
- No C-04 or other finding status/semantics changed. No duplicate bearer-token cookies, endpoint redesigns, or broad authentication changes.

### Status, tests, and limits

- A-05 remains **Open/pending W3 verification**. The implemented compatible scope is `/api/v1/auth`, not the exact `/api/v1/auth/refresh`; residual scope includes all `/api/v1/auth/*` routes. The exact refresh-only path is not safely usable while logout/logout-all depend on the refresh cookie.
- Focused tests were added/updated but **not executed**. No tests, lint/ESLint, builds, type-checks, smoke tests, audits, npm commands, or package/application scripts were run. No dependencies were added.
- `git diff --check` clean. Push-trigger inspection: no `.github/workflows` or CI configuration exists, so pushing to `001-auth-session-starter` does not automatically execute a GitHub Actions job; no manual dispatch or workflow suppression/bypass.
- This section is part of the atomic A-05 commit; the final commit hash, push result, final HEAD, and worktree status are reported in the checkpoint log/response. Preserve historical entries and do not amend prior commits.

---

## 11. C-23 centralized authorization policy (2026-12-16)

### Route/schema inventory

- Bearer-protected self routes: `GET/PATCH /api/v1/user/me`, `POST /api/v1/user/profile/avatar`, `POST /api/v1/user/email/request`, `POST /api/v1/user/security/password`, `PATCH /api/v1/user/security/2fa`. Each uses `authTokenMiddleware` and derives the acting user from `req.user.userId`; none accepts a target owner ID in the current contract.
- `/api/v1/auth/logout-all` uses `authTokenMiddleware` and `req.user.userId`; `/api/v1/auth/logout` is cookie/Bearer-based and is not an `authTokenMiddleware` route. `/api/v1/auth/refresh` is cookie-based. `/api/v1/user/email/confirm/:token` is public/token-based. `/test/*` is development-only and unauthenticated diagnostic traffic. `/api/v1/admin` has `operatorKeyMiddleware` mounted but no tracked admin routes.
- Schemas: `User` has no role/permission/owner-target fields; `RefreshToken.user` is the owner reference. There is no role or multi-user owned-resource model. No inline ownership checks were found in controllers/use-cases; they use `req.user.userId` or token-based flows.
- C-06 `/api/v1/admin` operator-key boundary remains a separate key-based guard; no admin routes exist, and this policy does not invent roles or operator identities.

### Centralized policy design

- `backend/middleware/auth/authorization-policy.js`: frozen `AUTH_ACTIONS` registry for current self-resource actions; strict 24-hex ObjectId validation; `evaluateSelfPolicy` requires a valid actor, valid owner, and exact actor/owner equality. Unknown actions, missing/malformed actors/owners, and mismatches are denied.
- `backend/middleware/auth/authorize.js`: fail-closed Express middleware. `authorizeSelf(action)` is for current self-only routes and derives the owner from the authenticated actor unless `req.authz.ownerId` is explicitly supplied. `authorizeResource(action)` is for future owned-resource routes and requires an explicit owner via `req.authz.ownerId`, `req.params.ownerId/userId`, or `req.body.ownerId/userId`; missing owners are denied. Missing actor returns the established 401 contract; unknown action/missing/malformed owner/mismatch returns a generic 403. No `next()` is called on denial, and responses do not include resource existence or internals.
- Wiring: the six self user routes and `/api/v1/auth/logout-all` now call `authorizeSelf` after `authTokenMiddleware`. Public email confirmation, cookie-based logout/refresh, and dev test routes are intentionally unchanged. No controller inline ownership logic was added.

### Tests added (not executed)

- New `backend/__tests__/unit/authorization-policy.test.js` covers unknown action, missing actor, missing owner/target, malformed IDs, matching self allow, cross-user 403 denial, strict ObjectId validation, and middleware behavior for both `authorizeSelf` and `authorizeResource` (blocks without `next`; allows authorized requests).
- No dependencies were added. No tests, lint/ESLint, builds, type-checks, smoke tests, audits, npm commands, or package/application scripts were run.

### Status and boundary

- C-23 remains **Open/pending W3 verification**. The centralized self-resource policy and route wiring are implemented and statically reviewed; runtime tests are unrun. No RBAC, new database role schemas, admin/CRUD endpoints, or unrequested authorization changes were introduced.
- Future admin or multi-user owned-resource routes must register an action in the policy and use `authorizeResource` with an explicit owner; the default deny remains mandatory. The policy/scope decision for future admin/owned-resource features is still not closed by this task.
- `git diff --check` clean. Push-trigger inspection: no `.github/workflows` or CI configuration exists, so pushing to `001-auth-session-starter` does not automatically execute a GitHub Actions job; no manual dispatch or workflow suppression/bypass.
- This section is part of the atomic C-23 commit; the final commit hash, push result, final HEAD, and worktree status are reported in the checkpoint log/response. Preserve the C-06/C-07 erratum and all historical entries; do not amend prior commits.
