# HEISEN-CORE — Subordinate Constitution (Compatibility Document)

> **Subordinate to `.specify/memory/constitution.md`.** The primary constitution is authoritative per `.windsurfrules`. This document preserves legacy `/speckit.*` rule sets for compatibility and applies only where the primary is silent. It must not contradict the primary; if any statement differs, the primary governs. This is a subordinate compatibility document, not a mirror.

## Project Identity
- Name: HEISEN-CORE
- Type: Full-stack authentication/session starter and foundation
- Stack: Next.js 15 (App Router) + Express.js + MongoDB (Mongoose) + Redis
- Auth Model: JWT access token in client memory + opaque, DB-backed, rotating refresh token in an HttpOnly cookie scoped to `/api/v1/auth/refresh`
- Authorization: No RBAC implemented; current surface is self-service and derives the subject from the verified token. RBAC is out of scope until explicitly planned.
- Testing: Backend Vitest (unit + integration); frontend has 32 test files and a Vitest config, but its runner/dependencies are being established
- UI: Tailwind CSS + shadcn/ui-style components

## SECTION 2: Frontend Architecture Rules

### Rule F1: Hook-Driven Feature Architecture
All business logic lives in custom hooks. Pages are thin connectors that import hooks and components, then wire them via props. Components are dumb (props only, no Redux, no API calls, no navigation).
Exceptions: auth-bootstrap.jsx, protected-guard.jsx, and public-guard.jsx are infrastructure components that are intentionally smart. Do not extract their logic into hooks.

### Rule F2: Feature-Based Folder Structure
New features must follow this structure:
- src/features/[feature]/hooks/ for custom hooks
- src/features/[feature]/components/ for feature UI components
- src/components/ui/ for shared dumb components only
- src/app/ for Next.js pages (connectors only)
- src/lib/ for utilities, config, notify
- src/store/ for Redux store and slices
Do not place feature-specific components in src/components/.

### Rule F3: Route Guards Use isBootstrapComplete
PublicGuard and ProtectedGuard check isBootstrapComplete from Redux. They do NOT check isLoading. isLoading changes during form submissions and causes guards to unmount forms. isBootstrapComplete is set once after AuthBootstrap finishes and never changes again.

### Rule F4: No Direct Sonner Imports
Only two files may import from "sonner":
- src/lib/notify.js imports { toast } for the NotificationService facade
- src/components/ui/sonner.jsx imports the Toaster component for mounting

Every other file in the project must use:
  import { NotificationService } from "@/lib/notify"

Toast calls use NotificationService static methods:
  NotificationService.success(msg, opts?)
  NotificationService.error(msg, opts?)
  NotificationService.warn(msg, opts?)
  NotificationService.info(msg, opts?)
  NotificationService.promise(promise, msgs)
  NotificationService.loading(msg, opts?)
  NotificationService.dismiss(id?)

Options use explicit parameter forwarding (id, description, duration, action).
No spread operator to Sonner API (Rule F9).

### Rule F5: Toast IDs for Interceptor Errors
All interceptor toasts must use fixed IDs to prevent duplicate stacking: session-expired, global-403, global-429, global-500, global-5xx, global-network, cross-tab-logout.

### Rule F6: AuthBootstrap Uses Raw Fetch
AuthBootstrap calls the refresh endpoint using raw fetch(), NOT the interceptor-equipped axios instance. This prevents circular dependency. It uses a useRef guard (hasAttemptedRestore) to prevent double execution in React Strict Mode.

### Rule F7: BroadcastChannel Rules
- Channel name: auth_channel
- LOGOUT broadcast: all tabs clear state and redirect. Uses sessionStorage flag logout_source to prevent same-tab duplicate toast. 1500ms setTimeout with pathname check before redirect.
- LOGIN broadcast: other tabs do window.location.href full reload to /dashboard. Uses sessionStorage flag login_source to prevent same-tab duplicate reload.
- Stale flags (logout_source, login_source) cleared on AuthBootstrap mount.
- Never broadcast during AuthBootstrap silent failure.

### Rule F8 (Future Standard): New Pages Must Follow This Template
Every new page must:
1. Be wrapped in ProtectedGuard or PublicGuard as appropriate
2. Import a custom hook for all business logic
3. Import components for UI
4. Wire hook return values to component props
5. Contain only local UI state (show/hide toggles, form visibility)
6. Never import useDispatch or useSelector directly

### Rule F9 (Future Standard): Strict Error Boundary Requirement for New Routes
Any future route group created in this project (e.g., `src/app/(settings)/`) MUST implement a dedicated `error.jsx` file. This is a mandatory architectural standard for all upcoming UI development to ensure graceful degradation.
Every new `error.jsx` must strictly adhere to this contract:
- Must include the `"use client"` directive at the top.
- Must accept `error` and `reset` as props.
- Must log the error silently via a `useEffect` hook.
- Must render a user-friendly fallback UI (absolutely NO raw stack traces exposed in production).
- Must include a functional "Try Again" button that triggers the `reset()` function.
- Must be styled consistently with the existing global error boundaries.

### Rule F10: Simulated Loading for UX Consistency
Every interactive page (Login, Dashboard, etc.) uses the custom `useSimulatedLoading` hook with a minimum delay (e.g., 0ms-500ms) to ensure smooth transitions and prevent layout shifts during fast API responses or client-side mounting. This is a mandatory UX standard.

### Rule F11: Route Structure
Protected routes live under the root or /settings/* path.
Public auth routes live under the (auth) route group.

Route map:
- / — Dashboard (protected, ProtectedGuard)
- /settings/profile — Profile settings (protected, settings layout)
- /settings/security — Security settings (protected, settings layout)
- /login, /signup, /forgot-password, /reset-password, /verify-email — Auth (public, PublicGuard)
- /settings — Redirects to /settings/profile (server redirect)

Every protected page or layout rendering TopNav must call useUserProfile()
and pass all 4 required props: initials, displayName, onLogout, avatarUrl.

Settings routes share a layout (settings/layout.jsx) that provides
TopNav, SettingsSidebar, and SettingsMobileNav. Individual settings
pages are thin connectors (hooks + content component + props).

### Rule F12: Loading Infrastructure
Three-layer loading model:

Layer 1 — Route transition: loading.jsx renders AppSplashScreen
(src/components/shared/app-splash-screen.jsx). Uses design tokens only.
Displays "Heisen Core" branding with pulsing dots.

Layer 2 — Guard resolution: ProtectedGuard and PublicGuard render
AppSplashScreen during isBootstrapComplete === false.
Messages: "Verifying your session..." (protected), "Preparing..." (public).

Layer 3 — Page mount: useTransitionReady hook (src/hooks/use-transition-ready.js)
controls skeleton-to-content transition. Returns { isReady }.
Skeleton components live in features/[feature]/components/skeletons/.

Skeleton naming: [page]-skeleton.jsx (e.g., login-skeleton.jsx, profile-skeleton.jsx).
Skeletons use the Skeleton primitive from @/components/ui/skeleton.
Settings skeletons use bg-card wrapper for contrast on bg-muted backgrounds.

### Rule F13: i18n String Ownership
All user-visible strings live in translation files (frontend/messages/en.json, frontend/messages/ar.json). Components consume translations via useTranslations() from next-intl (client components) or getTranslations() from next-intl/server (server components). useTranslations is a presentation hook — it lives INSIDE components, NOT in custom hooks (exception: hooks that call NotificationService may use useTranslations("toasts") for toast message strings). Brand-independent values (APP_NAME, logo path) stay in frontend/src/lib/config/brand-config.js and are interpolated into translations via {appName} parameters. To rebrand the app: change brand-config.js + swap logo asset. To add a language: add a new JSON file in frontend/messages/.

### Rule F14: Translation File Key Parity
Every key in en.json MUST have a corresponding key in ar.json (and any future locale file). Interpolation parameters ({paramName}) must match exactly across all locale files. CI should enforce parity before merge.

### Rule F15: Global Error i18n Exception
global-error.jsx renders its own html/body tags and has NO access to NextIntlClientProvider. It MUST use inline fallback messages passed to NextIntlClientProvider or component props. This is the ONLY file exempt from the standard useTranslations pattern.


## SECTION 3: Backend Architecture Rules

### Rule B1: App/Server Separation
- app.js: Creates Express app, registers middleware, mounts routes, exports app. Zero side effects on import. No dotenv, no DB connection, no app.listen().
- index.js: Imports app, calls dotenv.config(), validateEnv(), connectToMongo(), app.listen(). Production entry point only.
- Tests import app.js directly.

### Rule B2: Error Response Format
All error responses use this envelope:
success: false, message: "Human-readable error", errorCode: "MACHINE_READABLE_CODE", timestamp: "ISO-8601"
The field name is errorCode (not code, not error_code). All error responses MUST be formatted via the centralized `apiResponseManager` utility in `backend/utilities/general/response-manager.js`.
Standard codes: TOKEN_EXPIRED, TOKEN_INVALID, NO_ACCESS_TOKEN, MISSING_REFRESH_TOKEN, RATE_LIMITED, ALREADY_VERIFIED, VERIFICATION_TOKEN_EXPIRED.

### Rule B3: Cookie Configuration
- Cookie name: refresh_token (underscore, not camelCase)
- Path: /api/v1/auth/refresh (scoped to the refresh endpoint)
- HttpOnly: always true (never false, regardless of NODE_ENV)
- Secure: true in production, false in development
- sameSite: "Lax" (not strict — allows top-level navigations for future OAuth/payment integrations)
- MaxAge: variable based on rememberMe preference:
  - rememberMe: true → 30-day persistent cookie + 30-day DB token TTL
  - rememberMe: false → session cookie (no maxAge, expires on browser close) + 7-day DB token TTL (safety cleanup)
  - Note: session cookie and DB token TTL are intentionally different — cookie disappears on browser close, DB record expires after 7 days as orphan cleanup
- Cookie is set via setRefreshTokenCookie(res, value, rememberMe) in cookie-service.js
- Production should use the __Secure- prefix where the deployment permits; __Host- requires Path=/ and is incompatible with this scoped path.

### Rule B4: Environment Validation
- Critical variables (JWT secrets): throw and stop server
- Recommended variables (Ethereal/Mailtrap, CORS): warn and continue
- validateEnv() runs BEFORE any middleware or DB connection
- Tests set their own env vars BEFORE importing app.js

### Rule B5: Trust Proxy
app.set('trust proxy', 1) is the first line after Express app creation. Required for correct IP-based rate limiting behind proxies.

### Rule B6: Rate Limiter Test Bypass
Rate limiters bypass in test environment via the factory function. Applied at factory level so ALL limiters are bypassed. NODE_ENV === 'test' check.

### Rule B7: Axios Interceptor Response Handling Order
The response interceptor must process errors in this exact order:
1. 401 with errorCode TOKEN_EXPIRED → silent refresh (no toast)
2. 401 refresh failed → toast "session expired" + clearCredentials
3. No response (network error) → toast with id global-network
4. 403 → toast with id global-403
5. 429 → toast with id global-429 (includes Retry-After parsing)
6. 500 → toast with id global-500
7. 502/503/504 → toast with id global-5xx
8. All other errors → pass through (no toast)

The refresh call inside the interceptor must use a SEPARATE
plain axios instance (not the interceptor-equipped one) to
prevent infinite retry loops. The concurrent request queue
pattern (isRefreshing flag + failedQueue array) must be used.

### Rule B8 (Future Standard): New API Endpoints
Every new API endpoint must:
1. Have validation middleware with .bail() chains
2. Have a dedicated rate limiter (not just the global one)
3. Return the standard error envelope (Rule B2)
4. Have at least one integration test covering:
   - Happy path (correct status + body + DB state)
   - Validation failure (400)
   - Authorization failure (401/403)
5. Be registered in app.js route mounting section
6. Be documented in .env.example if it requires new env vars

### Rule B9: Standard Controller Response Handling
All controllers must delegate the final response formatting to the `sendUseCaseResponse` wrapper (found in `backend/controllers/auth/auth-shared.js`). This ensures that the use-case result (success, status, message, errorCode, data) is consistently mapped to the `apiResponseManager` envelope per Rule B2. Direct calls to `apiResponseManager` from controllers are discouraged for standard use-case flows.

## SECTION 4: Validation Rules

### Rule V1: Shared Helpers
- passwordRules(field) for all password fields except login
- emailRules({ checkDisposable }) for all email fields
- Login does NOT validate password strength (only existence)
- Forgot-password does NOT check disposable emails

### Rule V2: Validation Chain Patterns
- .bail() after every .notEmpty() and .isString()
- .customSanitizer() on OTP token fields (converts number to string)
- No .escape() anywhere (XSS handled at output/rendering layer)
- Error messages are user-facing, not developer-facing

### Rule V3: Verification Token Field Name
The verify-email endpoint expects { token } in req.body.
Not code, not verificationCode, not otp.

## SECTION 5: Testing Rules

### Rule T1: Vitest only. Not Jest.

### Rule T2: vi.mock() is hoisted. Never mock inside beforeEach with dynamic imports. Modules are already loaded by import time.

### Rule T3: Never mock bcrypt, jsonwebtoken, or Node.js crypto. Mock only external I/O (email service, Cloudinary).

### Rule T4: Integration Test Patterns
- Integration tests use supertest + mongodb-memory-server
- request(app) for stateless single-request tests
- request.agent(app) for cookie-dependent multi-step flows
- beforeEach wipes all collections + vi.clearAllMocks()
- vi.useRealTimers() must be restored after time-travel tests
- Integration tests must not call app.listen()

### Rule T5: Separate test commands.
npm run test:unit (fast, no DB), npm run test:integration (needs MongoMemoryServer), npm run test:coverage (unit only, 100% thresholds).

### Rule T6: 3-Layer assertions in integration tests.
Every happy-path test asserts HTTP status + response body + database state.

### Rule T7: Coverage Thresholds
Coverage thresholds are 100% on all auth utility files.
Coverage scope must be explicitly listed in vitest.config.js.
Do not rely on auto-discovery for coverage targets.

### Rule T8: Mock Email Service Default Export
The email service exports a default singleton instance.
Integration tests must mock the default export, not the
class constructor. EmailService.mock.instances will be
empty because the singleton is created at import time.
Token extraction reads mock calls from the mocked
singleton methods directly.

## SECTION 6: Security Rules

### Rule S1: Enumeration Prevention
Login wrong password and non-existent email return identical error messages and status codes. Forgot-password returns identical response regardless of email existence.

### Rule S2: Separate JWT Secrets
ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET must be different.

### Rule S3: Access tokens in Redux memory only. Never localStorage, sessionStorage, or any other persistent client storage. The refresh token is HttpOnly, scoped to /api/v1/auth/refresh, and must never appear in a response body.

### Rule S4: Token Reuse Detection
If a revoked refresh token is used, ALL active sessions for that user are revoked. Implemented in token-service.js:132-135.
Open test gap: DEF-009 / C-02 / A-01 — implemented, but rotation is not atomic and a dedicated concurrency/reuse integration test is required. Not promoted to "fully verified."

### Rule S5: Password Reset Session Revocation
When a password is reset, ALL active refresh tokens for that user are revoked. Implemented in reset-password.use-case.js:92-95.
Open test gap: DEF-010 / C-04 / C-11 / A-01 — implemented, but explicit all-session assertions and logout-all/access-token epoch enforcement are still required. Not promoted to "fully verified."

## SECTION 7: Open Implementation Gaps / Deferred Audit Findings (Non-Normative)
These behaviors are implemented or partially implemented but have known test/enforcement gaps. They are deferred tracking items, not normative rules until a separate task resolves them:

1. Token reuse detection: if a revoked refresh token is used, ALL user sessions should be revoked. (Implemented in refresh use case, but rotation is not atomic and no dedicated integration test verifies the all-session revocation path.)

2. Password reset revokes ALL active refresh tokens. (Implemented in reset-password use case, but no dedicated integration test verifies all sessions are cleared; logout-all/access-token epoch enforcement remains open.)

3. Password change session revocation (A-01 / DEF-003): the pre-save hook increments tokenVersion, but authTokenMiddleware does not enforce it; access tokens remain valid until expiry and refresh documents are not explicitly revoked.

4. Refresh cookie path (A-05 / C-03): current cookie-service.js uses path /, not /api/v1/auth/refresh.

## SECTION 8: Naming Conventions

### Files:
- Components: kebab-case (login-form.jsx)
- Hooks: camelCase with use prefix (useLogin.js)
- Utils: kebab-case (hash-utils.js)
- Tests: filename.test.js in __tests__/unit/ or __tests__/integration/
- Models: PascalCase (User.js, RefreshToken.js)

### Code:
- Redux actions: camelCase (setCredentials)
- Error codes: UPPER_SNAKE_CASE (TOKEN_EXPIRED)
- API routes: kebab-case (/verify-email)
- Cookie names: snake_case (refresh_token)
- Environment variables: UPPER_SNAKE_CASE (ACCESS_TOKEN_SECRET)

## SECTION 9: Forbidden Patterns

1. Any import from "sonner" in any file except src/lib/notify.js and src/components/ui/sonner.jsx
2. useDispatch or useSelector inside a component (except infrastructure)
3. dotenv.config() in app.js
4. app.listen() in app.js
5. Mocking bcrypt or jsonwebtoken in tests
6. Dynamic import for mocking inside beforeEach
7. isLoading in route guard conditions
8. .escape() in validation chains
9. Spread operator in notify.js options
10. Storing access tokens in localStorage, sessionStorage, or any persistent client storage
11. Same JWT secret for access and refresh tokens
12. Different error messages for wrong password vs missing email on login
13. Rendering TopNav without passing initials, displayName, onLogout, and avatarUrl props
14. Hardcoded user-visible English strings in components (use useTranslations)
15. useTranslations in server components (use getTranslations from next-intl/server)
16. Translation keys in en.json without matching keys in ar.json (or vice versa)
17. Importing from "@/lib/config/auth/" (deleted — all auth strings live in translation files)


## SECTION 10: Compatibility Notes (Non-Normative)

The legacy phase tracking and "You are HERE" markers in this document are historical template artifacts. They are not current status, acceptance criteria, or governance rules. Current HEISEN-CORE work is tracked in `specs/001-auth-session-starter/checkpoint-log.md` and the workstream task list. Do not use this section as a status report.

## SECTION 11: Internal Utilities (Documented, Not Binding)

These utilities exist in the codebase and are used across
multiple features. They are documented for awareness but are
not binding architectural constraints.

1. **UserActivityLogger** — backend/middleware/core/
   Audit trail logging for user actions.

2. **apiResponseManager** — backend/utilities/
   Centralized response formatter implementing Rule B2.

3. **Bull Queue** — used for email queue processing.
   Currently operational for mail delivery via Ethereal (development) and Mailtrap provider support.

4. **CloudinaryService** — backend/services/cloudinaryService.js
   Auto-creates user folder on registration. Mocked in
   integration tests via vi.mock().

5. **requestId middleware** — backend/middleware/core/
   Generates unique request ID for every incoming request.
   Essential for distributed tracing and log correlation.