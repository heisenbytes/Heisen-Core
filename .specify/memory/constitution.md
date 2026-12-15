<!--
Sync Impact Report — HEISEN-CORE Constitution v2.0.0
Version change: 1.1.0 -> 2.0.0 (MAJOR: project identity/scope realignment; Fantasy Coach-specific and non-applicable rules removed; applicable security/architecture rules preserved)
Modified principles: I.4 authentication model; I.5 token storage; I.6 feature domains; I.7 infrastructure; II.1/2/3 repository structure; III backend/frontend stack and testing; IV discovery stages; V.6 auth enforcement; VI.3 controller/use-case boundary; VII.4/5 storage/Redis; VIII token/cookie storage and deferred findings; IX testing/Postman; X env groups/shutdown/scraper; XI logging gaps; XII testing/agent boundaries; XIII/XIV governance consolidation; XV deferred audit findings; XVI master discovery prompt identity.
Added sections: XV Deferred Audit Findings (non-normative tracking); XVI Spec Kit Master Discovery Prompt (HEISEN-CORE).
Removed sections: duplicate XIII Governance/Agent Authority merge; Fantasy Coach-specific scraper/GridFS/Mailtrap-Resend/no-test-framework claims; stale Postman/phase tracking.
Templates requiring updates: .specify/templates/constitution-template.md (no change; generic), .specify/templates/spec-template.md / plan.md / tasks-template.md (reviewed; no mandatory-section changes), .windsurf/workflows/speckit.constitution.md (followed), .windsurf/workflows/speckit.validate.md (stale "no test framework" corrected).
Follow-up TODOs: frontend test runner/harness (current workstream Task 4), dependency remediation (Task 5), CTO Stage 1 security fixes (deferred).
-->

# HEISEN-CORE — Project Constitution

> **Highest-authority governance document.** All downstream agents — discovery, planning, task decomposition, coding, QA, and documentation — must treat every rule below as non-negotiable unless a superseding amendment is recorded in the Governance section.

---

## I. Core Architectural Principles

1. **Separation of Concerns is mandatory.** Backend and frontend are independent applications managed under separate `package.json` files at `backend/` and `frontend/`. They must never share runtime code, dependencies, or node_modules.
2. **API-first design.** The backend exposes a versioned REST API (`/api/v1/`). All frontend data access must go through this API; direct database access from the frontend is forbidden.
3. **ESM-only on the backend.** The backend declares `"type": "module"`. All new backend files must use ES Module `import`/`export` syntax. CommonJS `require()` is forbidden.
4. **JWT access tokens plus DB-backed refresh tokens.** Access tokens are short-lived JWTs (env: `ACCESS_TOKEN_EXPIRY`, default 15m) held in client memory. Refresh tokens are opaque, SHA-256-hashed, DB-backed records with rotation, reuse detection, and revocation via `POST /api/v1/auth/refresh`. This is not server-side session storage; it is a persistent refresh-token record.
5. **Token storage is split by purpose.** The access token is held in Redux memory only. The refresh token is an HttpOnly cookie scoped to `/api/v1/auth/refresh`, `Secure` in production, `SameSite=Lax`, and never placed in `localStorage`, `sessionStorage`, or any other persistent client storage. The refresh token must never appear in a response body; the access token may be returned once in an HTTPS response body to the client and held in memory.
6. **Feature ownership boundaries.** The implemented domains are `auth` and `user` (profile/security). Each domain feature owns its own route file, controller, use case, service, and model. Cross-domain calls go through services, not direct model imports. Any future domain must follow the same boundary and require a plan/task.
7. **Infrastructure is not optional.** Redis (rate limits, JTI blacklist, Bull email queue), Cloudinary (avatar/media), and email delivery (Nodemailer with Ethereal for development and Mailtrap provider support) are first-class dependencies. Discovery, planning, and implementation agents must treat them as required infrastructure, not optional extensions.
8. **No invented architecture.** Agents must not introduce layers, patterns, or abstractions that are not already present in the codebase without explicit user approval.

---

## II. Repository Organization Rules

1. **Root layout is fixed.** The repository root contains `backend/`, `frontend/`, `.specify/`, `.speckit/`, `.agent/`, `.agents/`, `.claude/`, `.github/` (agent definitions under `.github/agents/`), `.windsurf/`, and `docs/`. Agent command/workflow files live under `.claude/commands/`, `.windsurf/workflows/`, and `.github/agents|prompts/`. No new top-level application directories may be added without a constitution amendment.
2. **Backend directory structure must be preserved:**
   ```
   backend/
     config/          – DB connection, Cloudinary, environment setup
     controllers/     – Route handler logic
     errors/          – Custom error classes and error constants
     middleware/
       core/          – Logging, request ID, body parsing, CORS credentials, API version, uploads
       security/      – Helmet, rate limiting, XSS sanitization, upload limits
       auth/          – JWT validation, token middleware
       validation/    – Input validation middleware
       errors/        – 404 and global error handlers
     model/           – Mongoose document models
     routes/          – Express route definitions grouped by domain
     services/        – Domain business logic (auth, email, cloudinary, tokens)
     use-cases/       – Orchestration/business rules
     utilities/       – Shared helper utilities
     validators/      – express-validator rule sets
     postman/         – Postman collections/environments (Heisen-Core-Kit)
     docs/            – Swagger/OpenAPI and backend audit notes
     __tests__/       – Unit/integration tests
     index.js         – Application entry point
   ```
3. **Frontend directory structure must be preserved:**
   ```
   frontend/src/
     app/             – Next.js App Router pages/layouts
       (auth)/        – Auth route group: login, signup, forgot-password, reset-password, verify-email
       dashboard/     – Protected dashboard pages
     features/        – Domain feature hooks/components (auth, user, ...)
       [feature]/
         hooks/
         components/
     components/
       auth/          – Auth-specific UI components
       shared/        – Cross-feature reusable components
       ui/            – Design system primitives (Radix-based)
       utils/         – Component utility helpers
     hooks/           – Shared custom React hooks
     i18n/            – next-intl internationalisation messages and config
     lib/             – Configuration, utilities, pure helpers (no side effects)
       config/        – route-config.js and other runtime config
     providers/       – React context providers (Redux, theme, i18n)
     services/
       api/           – Axios API client and interceptors
       auth/          – Auth-specific service calls
       domain/        – Domain feature service calls
       storage/       – Cookie and local storage helpers
       ui/            – UI state helpers
     store/           – Redux Toolkit store
       slices/        – Feature slices: auth, user, ui, notifications
       root-reducer.js
       root-actions.js
       store-accessor.js
       index.js
     __tests__/       – setup.js, unit/, integration/
   ```
4. **No flat files in `src/`.** All source files must be placed inside a named subdirectory. The only permitted top-level file in `src/` is `middleware.js`.
5. **Config must not contain business logic.** Files in `config/`, `lib/config/`, and environment files must contain only initialization and configuration. No controller, service, or UI logic.

---

## III. Technology Stack Constraints

### Backend
| Constraint | Enforced Value |
|---|---|
| Runtime | Node.js (ESM, `"type": "module"`) |
| Framework | Express.js ≥ 4.18 |
| Database | MongoDB via Mongoose ≥ 8 |
| Cache / Queue | Redis (ioredis) + Bull |
| Auth | jsonwebtoken + bcrypt |
| File storage | Multer memory storage + Cloudinary SDK v2 (avatar/media) |
| Email | Nodemailer + Ethereal SMTP (development) and Mailtrap provider support; Resend is not used |
| Testing | Vitest 4 (unit + integration projects) |
| Logging | Pino |
| Docs | swagger-jsdoc + swagger-ui-express |
| Security | Helmet, express-rate-limit, rate-limit-redis, xss |
| Validation | express-validator |
| Dev runner | nodemon |

### Frontend
| Constraint | Enforced Value |
|---|---|
| Framework | Next.js 15 (App Router, Turbopack) |
| UI Library | React 19 |
| Styling | Tailwind CSS v4 + PostCSS |
| Component system | Radix UI |
| Animation | Framer Motion |
| State management | Redux Toolkit + redux-persist |
| Forms | react-hook-form + @hookform/resolvers |
| Schema validation | Zod v4 |
| HTTP client | Axios |
| Internationalisation | next-intl |
| Icons | lucide-react |
| Linting | ESLint 9 (eslint-config-next) |
| Test tooling | Vitest config present; runner/dependencies being established |

1. **No stack substitution.** Agents must not substitute, add, or remove framework-level dependencies without explicit user approval.
2. **Tailwind v4 syntax only.** Tailwind v4 uses `@import "tailwindcss"` in CSS, not `@tailwind base/components/utilities`. Agents must write Tailwind v4-compatible code.
3. **No CSS-in-JS.** Styling must use Tailwind utility classes. Inline `style={}` props are permitted only for dynamic values that cannot be expressed as Tailwind classes.
4. **No direct DOM manipulation.** React components must use declarative patterns. `document.querySelector`, `innerHTML`, and direct DOM operations are forbidden in React code.
5. **Zod schemas must co-locate with their form.** Validation schemas must be defined in or directly alongside the component file they serve.
6. **Testing framework status.** Backend Vitest 4 is installed and used for unit/integration projects. The frontend has 32 test files and a Vitest config, but its runner/dependencies are not installed; the frontend harness is an active workstream. Do not claim a green frontend suite until that harness is verified. Any new framework or dependency requires a constitution amendment.

---

## IV. Discovery and Evidence Rules

1. **Evidence-first discovery.** No architectural claim may be made before file-level inspection. Every conclusion must cite at least one file path, configuration entry, dependency declaration, or code pattern.
2. **Observed facts, inferences, and unknowns must be separated.** Discovery artifacts must contain three labelled sections: `FACTS` (directly observed), `INFERENCES` (reasoned from evidence), `UNKNOWNS` (evidence absent or contradictory).
3. **Confidence levels are mandatory.** Every inferred conclusion must carry an explicit confidence level: `HIGH`, `MEDIUM`, or `LOW`. Low-confidence inferences require escalation before acting.
4. **No broad architecture assumptions before inspection.** Agents must not assume monorepo tooling, microservices, shared libraries, or deployment targets before inspecting the corresponding configuration files.
5. **Infrastructure discovery is mandatory before planning.** Discovery agents must inspect and document: `.env.example`, `config/`, Redis configuration, Cloudinary configuration, email service configuration, and any CI/deployment files before producing a discovery artifact.
6. **Ambiguity must be surfaced, not resolved by assumption.** When evidence is missing or contradictory, agents must surface the ambiguity as an `UNKNOWN` and request clarification before proceeding.
7. **Discovery must proceed outside-in:**
   - Stage 1: Repository layout, package files, workspace configuration
   - Stage 2: Build and tooling files (next.config.mjs, jsconfig.json, eslint.config.mjs, postcss.config.mjs)
   - Stage 3: Entry points (`backend/index.js`, `frontend/src/app/layout.jsx`, `frontend/src/middleware.js`)
   - Stage 4: Module and feature boundaries (routes, controllers, slices, services)
   - Stage 5: Data layer (Mongoose models, Redis usage, Multer/Cloudinary upload usage; note any legacy GridFS dependency as unused/not on the current path)
   - Stage 6: Infrastructure (env files, config/, Cloudinary, email, Bull queues)
   - Stage 7: Tests, CI, deployment (if present)

---

## V. State Management Rules

1. **Redux Toolkit is the only permitted global state manager.** Context API may be used only for UI-scoped, non-persistent state (e.g., theme, modal open/close).
2. **Store slices must be feature-scoped.** Permitted slices: `auth`, `user`, `ui`, `notifications`. New slices require a named domain and must not duplicate data already owned by another slice.
3. **Async data fetching uses plain Axios service calls, not RTK Query.** RTK Query is not installed. Async operations belong in service files under `src/services/`, dispatched from components or hooks.
4. **redux-persist is active.** Agents must not add `localStorage` calls for any data already managed in the Redux store. Persistence configuration must be respected and not duplicated.
5. **No cross-slice direct imports.** Slices must not import from each other directly. Cross-slice orchestration must use root actions or middleware.
6. **Auth state is the source of truth for UI authentication decisions.** `src/middleware.js` performs cookie-based route protection and redirect logic; the backend auth middleware enforces authentication on protected routes. Client-side authentication state comes from the Redux auth slice and is restored via bootstrap/refresh; the three must remain consistent.

---

## VI. API Design Standards

1. **All API routes must be prefixed with `/api/v1/`.** The version prefix is enforced by the `createApiVersionMiddleware` applied globally in `backend/index.js`.
2. **Route groups must map to domain models.** Route files live at `routes/<domain>/<domain>-routes.js`. Each domain gets exactly one route file.
3. **Controllers must not contain business logic.** Controllers parse requests, delegate to a use case, and return a formatted response. Use cases contain orchestration/business rules; services own infrastructure such as tokens, email, Cloudinary, and queues. Do not put business logic in controllers or push all logic into generic services.
4. **HTTP method semantics must be respected.** `GET` must be idempotent and side-effect-free. `POST` creates resources. `PUT`/`PATCH` updates. `DELETE` removes. Non-standard usage requires justification.
5. **Error responses must use the centralized error handler.** Controllers must throw custom error class instances (from `errors/`). They must not write raw `res.status().json()` error responses.
6. **CORS is configured via environment variables.** `ALLOWED_ORIGINS`, `ALLOWED_METHODS`, `ALLOWED_HEADERS`, and `EXPOSED_HEADERS` are sourced from `.env`. Agents must not hardcode CORS values in code.
7. **API versioning is header-based.** The `X-API-Version` header is exposed. Breaking changes must increment the version prefix and update `createApiVersionMiddleware`.
8. **Swagger docs must be maintained for all public routes.** JSDoc `@swagger` annotations are required on all routes in `routes/`. Discovery agents must treat missing Swagger coverage as a known gap.
9. **Rate limiting is mandatory on all public endpoints.** The `createRateLimiterMiddleware` uses Redis-backed storage (`rate-limit-redis`). New public routes must be covered.

---

## VII. Data Layer and Persistence Rules

1. **Mongoose is the only permitted ODM.** No other MongoDB library (native driver, Prisma, etc.) may be introduced.
2. **All models must be defined in `backend/model/`.** No model definitions may exist in controllers, services, or route files.
3. **Models must use explicit schema definitions.** Schemas must declare field types, required flags, defaults, and validation constraints. Schemaless documents are forbidden.
4. **File uploads use Multer memory storage plus Cloudinary.** Avatar uploads are buffered by Multer and uploaded to Cloudinary; GridFS is not the current storage path. Legacy `multer-gridfs-storage`/`gridfs-stream` dependencies, if still present, are unused/legacy and must be justified or removed under dependency governance. Agents must not add a second storage layer without approval.
5. **Redis is used for rate limits, JTI blacklist state, caching, and job queuing only.** Redis must not be used as a primary domain data store. Persistent domain data belongs in MongoDB. Blacklist/rate-limit state is ephemeral or TTL-backed and is not a substitute for authoritative session records.
6. **Bull queue jobs must have error handlers.** All Bull queue processor functions must implement a catch block and emit a log on failure.
7. **DB connection mode is environment-controlled.** `DB_CONNECTION_MODE=local` uses local MongoDB; `DB_CONNECTION_MODE=atlas` uses MongoDB Atlas URI. Connection logic lives exclusively in `config/connect-db.js`.
8. **No raw MongoDB connection strings in application code.** Connection URIs must be read from environment variables only.

---

## VIII. Validation and Security Requirements

1. **All user input must be validated with express-validator.** Validator rule sets must live in `backend/validators/`. They must be applied as route middleware before the controller runs.
2. **XSS sanitization middleware is globally applied.** The `createSanitizeMiddleware` (using the `xss` library) runs on all requests. Agents must not remove or bypass it.
3. **Passwords must be hashed with bcrypt before storage.** Plaintext passwords must never be stored or logged.
4. **JWT tokens must declare `iss`, `aud`, and `exp` claims.** Issuers and audiences are set via `JWT_ISSUER` and `JWT_AUDIENCE` environment variables.
5. **Refresh token rotation must be implemented.** Each successful refresh call must invalidate the old refresh token and issue a new one.
6. **Helmet is globally applied.** The `helmetMiddleware` runs before all routes. Agents must not modify Helmet defaults without documented justification.
7. **Secrets must only exist in environment variables.** API keys, JWT secrets, database credentials, and cloud service tokens must never appear in source code.
8. **Frontend security headers are defined in `next.config.mjs`.** All security headers (`X-Frame-Options`, `X-Content-Type-Options`, `CSP`, `Referrer-Policy`, `Permissions-Policy`) must be maintained in the Next.js headers config.
9. **Silent token refresh runs through the auth bootstrap/refresh path.** `src/middleware.js` performs cookie-based route protection; the client auth bootstrap calls the refresh endpoint when needed. Agents must not duplicate refresh logic in client components or treat middleware as the sole auth enforcement point.
10. **Token storage and cookie scope.** The refresh token is an HttpOnly cookie named `refresh_token`, scoped to `/api/v1/auth/refresh`, `Secure` in production, `SameSite=Lax`, with the `rememberMe`-derived max age; it must never appear in a response body. The access token is returned once in an HTTPS response body and held in Redux memory only; it must never be persisted to `localStorage`, `sessionStorage`, or a non-HttpOnly cookie. Use the `__Secure-` cookie prefix in production where the deployment permits; `__Host-` requires `Path=/` and is incompatible with the scoped refresh path.

---

## IX. Testing Requirements

1. **Backend Vitest is installed and used.** The backend has unit and integration Vitest projects. The frontend has 32 test files and a Vitest config, but its runner/dependencies are not installed; the frontend harness is an active workstream. Do not claim a green frontend suite until that harness is verified. Agents must not generate test files, mock setups, or test configuration for a framework that is not installed/configured without a constitution amendment.
2. **The `/test` route group exists for development-only manual testing.** It is gated by `NODE_ENV === "development"` in `backend/index.js`. This is not a substitute for an automated test suite.
3. **Health check endpoint is available at `GET /api/v1/health`.** It must verify database connectivity and return structured status. Agents must preserve this endpoint.
4. **The current Postman collection is `backend/postman/Heisen-Core-Kit.postman_collection.json` with `Heisen-Core-Kit.postman_environment.json`.** `backend/postman/New-Starter-Kit.*` is legacy/template material and is not authoritative. Discovery agents must treat the Heisen-Core-Kit collection as a manual integration reference, not authoritative API documentation.
5. **Vitest is the backend framework; the frontend harness is being established.** Any new framework or dependency requires a constitution amendment before test scaffolding begins. The frontend suite must not be claimed green until the harness is verified.

---

## X. Infrastructure and Deployment Standards

1. **Environment variables are the only permitted configuration mechanism.** No config files that embed secrets, credentials, or environment-specific values in source code.
2. **`.env` files must never be committed.** `.env.example` is the only committed reference. All services must document their required variables in `.env.example`.
3. **Environment variable groups are segregated by concern:**
   - `DB_*` — database connection
   - `ACCESS_TOKEN_*` / `REFRESH_TOKEN_*` / `JWT_*` — token configuration
   - `REDIS_URL` / `REDIS_*` — Redis connection and queue
   - `CLOUDINARY_*` — media storage
   - `ETHEREAL_*` / `MAIL_FROM_*` — email delivery (Ethereal development; Mailtrap provider support)
   - `ALLOWED_*` — CORS policy
   - `COOKIE_*` — cookie domain/name scoping
   - `RATE_LIMIT_*` — rate-limit thresholds
   - `FRONTEND_URL` / `CLIENT_URL`, `PORT`, `API_URL`, `BASE_URL`, `NODE_ENV` — server/client runtime
4. **The frontend proxies all API calls through Next.js rewrites.** The rewrite rule in `next.config.mjs` maps `/api/:path*` to `${NEXT_PUBLIC_API_URL}/api/:path*`. Agents must not configure Axios base URL to point directly to the backend without this proxy.
5. **CI/CD absence is a tracked operational gap, not a normative requirement.** At ratification, no CI/CD pipeline was detected. Discovery/planning agents must flag the absence as an `UNKNOWN`/gap (C-15) and request a deployment strategy; they must not auto-generate CI without user approval.
6. **Containerization absence is a tracked operational gap, not a normative requirement.** No `Dockerfile`, `docker-compose.yml`, or similar was detected. Flag it as an `UNKNOWN`/gap (C-15) and request a container/deployment strategy.
7. **Graceful shutdown is implemented in `backend/index.js`.** `SIGINT` and `SIGTERM` handlers close the HTTP server before disconnecting MongoDB. Redis/Bull drain/close is a tracked operational gap (C-15) and must not be claimed complete until implemented. Preserve the HTTP/Mongo shutdown sequence.
8. **No scraper service is part of this repository.** Any `SCRAPER_BASE_URL` in legacy examples is stale; do not treat an external scraper as a current dependency.

---

## XI. Observability and Operational Rules

1. **Pino is the logger.** All backend log output must use `emitLogMessage()` from `utilities/general/emit-log.js`, which wraps Pino. `console.log` is forbidden in production code paths. The current backend contains tracked console violations (C-06/C-09); they must be remediated, not treated as policy exceptions.
2. **Structured logging is mandatory.** Log entries must include log level, message, and context (request ID where available). Unstructured string concatenation in logs is prohibited.
3. **Request IDs are injected per request.** The `createRequestIdMiddleware` assigns a unique ID to every request. This ID must be propagated in responses and log entries.
4. **User activity logging is active.** `createUserActivityLogger` tracks authenticated user actions. Agents must not remove excluded routes (`/test-error`, `/assets`) from its config without justification.
5. **Health check must return database connection status.** Any degradation in database connectivity must be reflected in the health check response body.
6. **Log files persist to `backend/logs/`.** This directory must be gitignored and must not accumulate unbounded logs in production without rotation policy.
7. **Morgan is installed but Pino is preferred.** If Morgan and Pino both appear in a given middleware chain, the duplication must be flagged and resolved in favour of Pino.

---

## XII. AI Agent Behavioral Constraints

1. **Evidence before action.** Agents must read and cite relevant source files before writing, modifying, or deleting code. Stating "I assume X" without a file citation is a protocol violation.
2. **No silent modifications.** Agents must not rename, move, or refactor existing files or functions as a side effect of an unrelated task. Refactoring must be an explicit, approved task.
3. **One domain per task.** A task must not simultaneously modify backend models, backend services, frontend slices, and frontend components unless a dedicated cross-cutting task has been approved.
4. **Constitution compliance is checked before task execution.** Before implementing any task, the executing agent must verify that the planned changes do not violate any section of this constitution.
5. **Ambiguity escalates, it does not default.** When a requirement is unclear or when evidence is missing, agents must stop and surface the ambiguity. They must not choose a default implementation silently.
6. **Confidence levels govern action.** `HIGH` confidence: proceed. `MEDIUM` confidence: proceed with documented assumptions. `LOW` confidence: stop and escalate.
7. **Deprecated patterns must not be reintroduced.** RBAC-based middleware, role-permission models, and session-based auth were removed. Agents must not reintroduce them.
8. **All generated code must match the project's module format.** Backend: ESM `import`/`export`. Frontend: ESM, React functional components with hooks. Class components are forbidden.
9. **No test files without an installed/configured framework.** Backend Vitest is installed. Frontend test files exist but the runner/harness is being established; do not claim a green frontend suite until it is verified. Generating tests for a framework that is not installed/configured requires a constitution amendment.
10. **Discovery artifacts produced by discovery agents must follow the canonical format defined in Section IV.** They must be stored in `.specify/memory/` and referenced by planning and task decomposition agents before they begin work.
11. **Infrastructure gaps must be flagged, not silently handled.** Missing CI, containerisation, or deployment configuration must appear as documented `UNKNOWNS` in the discovery artifact and must not be auto-generated without user approval.
12. **The constitution supersedes all other guidance files.** If a conflict exists between this document and any workflow, prompt, or template, this constitution takes precedence.

---

## XIII. Governance

1. **This constitution supersedes all other practices, templates, and agent instructions.**
2. **Amendments require:** written rationale, identification of the impacted sections, a migration plan for existing code, and explicit user ratification recorded below.
3. **All agents must verify compliance before task execution.** Non-compliance findings must be surfaced before implementation begins, not after.
4. **Complexity must be justified.** New dependencies, architectural layers, and patterns must be justified against an existing problem. Preemptive abstraction is forbidden.
5. **Constitution amendments are recorded with a version increment and ratification date below.**

---

**Version**: 2.0.0 | **Ratified**: 2026-03-10 | **Last Amended**: 2026-12-15

_Amendment 2.0.0_: Realigned the constitution to HEISEN-CORE; removed Fantasy Coach-specific and non-applicable rules; corrected token storage, cookie scope, testing, file storage, email providers, and discovery/Postman references; consolidated the agent authority/gate rules into Section XIV; added Section XV deferred audit findings (non-normative) and Section XVI master discovery prompt.

---

---

## XIV. Agent Authority Boundaries and Gate Rules

This section is the authoritative governance reference for all agents operating within the Spec Kit delivery pipeline. Every rule below is non-negotiable and overrides any individual workflow file instruction.

### 1. Agent Inventory and Workflow Mapping

| Agent | Full Definition | Entry Workflow | Stage in Lifecycle |
|---|---|---|---|
| Requirements Analyst | `speckit.requirements-analyst.md` | `speckit.specify`, `speckit.clarify` | Feature start |
| Solution Architect | `speckit.solution-architect.md` | `speckit.plan` | Post-spec |
| Delivery Planner | `speckit.delivery-planner.md` | `speckit.tasks`, `speckit.analyze` | Post-plan |
| Implementation Engineer | `speckit.implementation-engineer.md` | `speckit.implement` | Post-tasks |
| QA Validator | `speckit.validate.md` | `speckit.validate` | Post-implement |
| Documentation Writer | `speckit.document.md` | `speckit.document` | Conditional — post-QA-PASS |

### 2. Exclusive Memory Write Ownership

Each memory artifact has exactly one writing agent. No other agent may write to that file except as an explicitly noted exception.

| Memory Artifact | Sole Writer | Permitted Readers | Exception |
|---|---|---|---|
| `.specify/memory/constitution.md` | Requirements Analyst (via `speckit.constitution`) | All agents | Any agent may flag a violation; only RA may author the amendment. |
| `.specify/memory/discovery.md` | Requirements Analyst (master discovery prompt) | All agents | Re-triggered by user only. |
| `specs/NNN/spec.md` | Requirements Analyst | SA, DP, QA | None — no other agent writes to `spec.md`. |
| `specs/NNN/plan.md` | Solution Architect | DP, IE, QA | None. |
| `specs/NNN/research.md` | Solution Architect | DP, IE | None. |
| `specs/NNN/data-model.md` | Solution Architect | DP, IE, QA, DW | None. |
| `specs/NNN/contracts/*` | Solution Architect | DP, IE, QA, DW | None. |
| `specs/NNN/quickstart.md` | Solution Architect (skeleton) → Documentation Writer (final) | IE, QA | DW overwrites SA skeleton — only permitted after QA PASS verdict. |
| `specs/NNN/tasks.md` | Delivery Planner (structure) | IE (marks `[x]` only), QA | IE may change `[ ]` → `[x]` only. No structural edits. |
| `specs/NNN/analysis-report.md` | Delivery Planner | IE, QA | None. |
| `specs/NNN/checkpoint-log.md` | Delivery Planner (initializes) → Implementation Engineer (appends) | QA | DP initializes header. IE appends phase records. Neither may delete records. |
| `specs/NNN/validation-report.md` | QA Validator | DW, IE (on rejection) | None. |
| `specs/NNN/defect-log.md` | QA Validator (primary) | RA, SA, DP, IE (read target records) | IE may append `PLANNING_GAP` records only. |
| `specs/NNN/docs/*` | Documentation Writer | None (final output) | None. |

### 3. Mandatory Gate Rules (Rule IDs)

These gate rules are referenced by their IDs throughout all workflow files. A gate MUST be enforced before the downstream agent is permitted to begin.

**Rule RA-1 — Spec gate before architecture**
`specs/NNN/spec.md` must contain zero `[NEEDS CLARIFICATION]` markers AND `specs/NNN/checklists/requirements.md` must be all-pass before Solution Architect may begin `speckit.plan`.

**Rule SA-1 — Architecture gate before task decomposition**
`specs/NNN/plan.md` Handoff Readiness checklist must be all-pass AND the Constitution Check section must show all gates PASS or VIOLATION+JUSTIFICATION before Delivery Planner may begin `speckit.tasks`.

**Rule DP-1 — Analysis gate before implementation**
`specs/NNN/analysis-report.md` must exist AND `Status: APPROVED` (zero CRITICAL findings) before Implementation Engineer may begin `speckit.implement`. This gate is non-optional. No `speckit.implement` invocation is legitimate without an APPROVED `analysis-report.md`.

**Rule IE-1 — Completion gate before validation**
All tasks in `specs/NNN/tasks.md` must be marked `[x]` AND `specs/NNN/checkpoint-log.md` must have one COMPLETE record per phase with zero FAILED records before QA Validator may begin `speckit.validate`.

**Rule QA-1 — PASS gate before documentation**
`specs/NNN/validation-report.md` must exist AND `Verdict: PASS` before Documentation Writer may begin `speckit.document`. Documentation Writer must halt immediately if `Verdict: REJECT` or if `validation-report.md` is absent.

**Rule QA-2 — Rejection escalation cap**
Any defect type that has been rejected twice (recorded in `defect-log.md` as `QA Run: 2`) and remains unresolved triggers mandatory escalation to the user on the third occurrence. No further routing is permitted without user intervention.

### 4. Agent Authority Prohibitions

The following actions constitute authority boundary violations. Any agent that detects a violation must surface it before proceeding.

| Prohibition | Violating Agent Category | Why |
|---|---|---|
| Writing to `spec.md` | Any agent except Requirements Analyst | Spec ownership is exclusive. Changes without RA review corrupt the requirements baseline. |
| Writing to `plan.md`, `research.md`, `data-model.md`, `contracts/` | Any agent except Solution Architect | Architecture ownership is exclusive. Downstream changes invalidate the task decomposition. |
| Marking tasks `[x]` in `tasks.md` | Any agent except Implementation Engineer | Only IE has confirmed task execution. Premature marking breaks QA validation traceability. |
| Writing to `validation-report.md` or `defect-log.md` | Any agent except QA Validator (and IE for `PLANNING_GAP` exception) | Validation ownership is exclusive. Contamination breaks the rejection routing model. |
| Producing documentation artifacts | Any agent except Documentation Writer | Documentation must reflect validated, not planned, reality. Only DW may make this judgement. |
| Starting `speckit.implement` without APPROVED `analysis-report.md` | Implementation Engineer | Rule DP-1. No exceptions. |
| Starting `speckit.document` without PASS `validation-report.md` | Documentation Writer | Rule QA-1. No exceptions. |
| Introducing new dependencies without constitution amendment | All agents | Section III. Technology Stack Constraints are locked. Any new dependency requires `speckit.constitution` amendment first. |
| Invoking RBAC, role, or permission logic | All agents | Section XII eliminates RBAC from this project. No agent may reintroduce it. |

### 5. Defect Taxonomy and Routing Quick Reference

All agents that discover a defect must classify it using this taxonomy before routing:

| Type | Root Cause | Route To |
|---|---|---|
| `REQUIREMENTS` | Spec ambiguous, untestable, or contradictory | Requirements Analyst |
| `PLANNING_GAP` | Plan missing component, data definition, or contract | Solution Architect |
| `COVERAGE_GAP` | `tasks.md` missing tasks covering a requirement | Delivery Planner |
| `IMPL` | Code does not match `plan.md` | Implementation Engineer |
| `SECURITY` | Missing auth guard, token in wrong location, unsanitized input | Implementation Engineer |
| `INFRA` | Missing env handling, misconfigured Redis/Cloudinary | Implementation Engineer |
| `CONSTITUTION` | Code or plan violates a section MUST rule | Layer that introduced the violation |

---

## XV. Deferred Audit Findings (Non-Normative Tracking)

Status as of 2026-12-15. These findings are **deferred and open**. They are tracked here for traceability only; this constitution does not implement them and they are not normative security requirements until a separate task/plan resolves them. The CTO report remains the source of detail; this table is the Spec Kit tracking index. Current code may deviate from the intended security posture; the audit IDs remain authoritative for the remediation backlog.

| ID | Finding | Severity | Status / basis |
|---|---|---|---|
| C-01 | Password-reset/email-change links built from request Origin/Referer/Host; no configurable base URL | Critical | Open/deferred |
| C-02 | No refresh-token reuse-detection atomicity/revocation test; production returns 500 on reuse (login path) | High | Open/deferred |
| C-03 | Refresh cookie path `/` instead of `/api/v1/auth/refresh` | High | Open/deferred; current `cookie-service.js` uses `/` |
| C-04 | Password reset revokes refresh tokens but does not revoke access tokens; no logout-all/access-token epoch | High | Open/deferred |
| C-05 | No CSRF protection on cookie-authenticated endpoints | High | Open/deferred |
| C-06 | User enumeration on registration; distinct responses/messages | High | Open/deferred; conditional |
| C-07 | SMTP/email secrets in environment, no key rotation/secret management | High | Open/deferred |
| C-08 | No request size/JSON limit configured; default limits may be absent | Medium | Open/deferred |
| C-09 | Sensitive data in logs (passwords, tokens, user identifiers) | Medium-High | Open/deferred |
| C-10 | HTTP caching headers may permit sensitive response caching | High/Medium | Open/deferred |
| C-11 | No CSRF/session-fixation hardening on password reset/email change | Medium | Open/deferred |
| C-12 | Outdated dependencies with no version pins/integrity beyond lockfile | Low | Open/deferred |
| C-13 | Missing rate limiting on OTP/verification endpoints (conditional) | Medium | Open/deferred |
| C-14 | Dependency audit: backend full 67 (6 critical/32 high/19 moderate/10 low); production-only 57 | High | Open/deferred; count corrected from Phase 0 |
| C-15 | No CI/CD, containerization, graceful Redis/Bull shutdown | High | Open/deferred (operational) |
| C-16 | No API rate limiting on expensive endpoints (conditional) | Medium/Low | Open/deferred |
| C-17 | No request validation/limits on some routes (conditional) | Low-Medium | Open/deferred |
| C-18 | No health/readiness depth or structured dependency checks | Low | Open/deferred |
| C-19 | No CORS origin allowlist tests | Medium | Open/deferred |
| C-20 | No API documentation consistency checks | Low | Potential/Open |
| C-21 | No test for email send failures | Medium-Low | Open/deferred |
| C-22 | No test for 404/error envelope | Medium | Open/deferred |
| C-23 | Informational: no known exploit | Informational | No current exploit |
| A-01 | Change-password increments tokenVersion but middleware does not enforce; refresh docs not explicitly revoked | High | Partial/Open; current pre-save hook exists |
| A-02 | 2FA login integration returns 500 instead of 200; SMTP credentials rejected | Medium | Open/test isolation |
| A-03 | Frontend lint crashes in eslint-config-next flat config | Medium | Open/tooling |
| A-04 | Frontend tests unexecutable: no runner/devDeps/test script | Medium | Open/tooling |
| A-05 | Refresh cookie path `/` | Medium | Open; current `cookie-service.js` |

---

## XVI. Spec Kit Master Discovery Prompt

> **Purpose:** Paste the block below into Antigravity IDE (or any compatible agentic environment) to run a complete, evidence-first repository discovery of HEISEN-CORE. The output is a normalized canonical discovery artifact stored in `.specify/memory/` that all downstream planning, task decomposition, and coding agents must read before beginning work.

---

```
## SPEC KIT — MASTER DISCOVERY PROMPT
### HEISEN-CORE | Evidence-First Repository Discovery

---

#### PREAMBLE — ACCESS ASSUMPTIONS

Before beginning discovery, confirm the following access conditions and record them in the artifact:

- [ ] Can you list and read files in the repository? (Required)
- [ ] Can you execute terminal commands (`npm`, `node`, `git`)? (Optional — record YES/NO)
- [ ] Can you read `.env` files? (Optional — record YES/NO; do NOT log secrets)
- [ ] Can you access `node_modules/`? (Optional — record YES/NO)

If file read access is unavailable, stop and report the access failure. Do not proceed with partial access unless the user explicitly permits it.

---

#### SECTION 1 — SCOPE AND DISCOVERY CONTRACT

You are a senior discovery agent. Your task is to inspect this repository and produce a canonical discovery artifact at `.specify/memory/discovery.md`.

This prompt governs your behavior during discovery:

1. You MUST read files before making any claim about them.
2. You MUST separate FACTS, INFERENCES, and UNKNOWNS in every section.
3. Every INFERENCE must carry a confidence level: HIGH, MEDIUM, or LOW.
4. LOW confidence inferences must include an escalation note specifying what evidence is needed.
5. You MUST treat infrastructure as mandatory. Missing infrastructure evidence is an UNKNOWN, not an absence.
6. You MUST NOT invent, assume, or extrapolate architecture that is not supported by direct file evidence.
7. You MUST follow the discovery sequence defined in Section 5.
8. At the end, you MUST produce a normalized discovery artifact in the format defined in Section 6.

---

#### SECTION 2 — KNOWN CONTEXT

The following is already known from the project constitution. Do not re-derive these unless you find contradicting evidence. If you find contradictions, surface them as UNKNOWNS.

- Repository type: Two-app workspace (not a monorepo with shared tooling). `backend/` and `frontend/` are independent Node.js applications.
- Backend: Express.js (ESM, `"type": "module"`), entry at `backend/index.js`, port 4000 (env: `PORT`).
- Frontend: Next.js 15 (App Router, Turbopack enabled), entry at `frontend/src/app/layout.jsx`, dev port 3000.
- Database: MongoDB via Mongoose, connection controlled by `DB_CONNECTION_MODE` (local|atlas), configured in `backend/config/connect-db.js`.
- Auth: JWT access token in client memory + opaque, DB-backed, rotating refresh token in an HttpOnly cookie; cookie scoped to `/api/v1/auth/refresh`; silent refresh through the auth bootstrap/refresh path, with cookie-based route protection in `frontend/src/middleware.js`.
- Redis: ioredis + Bull queue, `REDIS_URL` env variable.
- Media: Multer memory storage + Cloudinary SDK v2; no GridFS on the current upload path.
- Email: Nodemailer + Ethereal SMTP (development) and Mailtrap provider support; Resend is not used.
- Logger: Pino, via `backend/utilities/general/emit-log.js`.
- State: Redux Toolkit + redux-persist, slices in `frontend/src/store/slices/`.
- i18n: next-intl in `frontend/src/i18n/` and `frontend/messages/`.
- API prefix: `/api/v1/`.
- Security: Helmet, express-rate-limit (Redis-backed), xss, bcrypt.
- Docs: swagger-jsdoc + swagger-ui-express.

---

#### SECTION 3 — DISCOVERY SEQUENCE

Execute the following stages in order. Do not skip a stage. If a stage cannot be completed, record the reason as an UNKNOWN and continue.

**STAGE 1 — Repository Shape**

Inspect:
- Root directory listing
- `backend/` top-level listing
- `frontend/` top-level listing
- `.specify/` and `.speckit/` listing
- `.agent/` / `.agents/` listing
- `.claude/commands/` listing
- `.github/agents/` and `.github/prompts/` listing
- `.windsurf/workflows/` listing

Record:
- Confirmed directories and their contents
- Files that are present but not listed in the constitution (surface as INFERENCES or UNKNOWNS)
- Files mentioned in the constitution that are missing (surface as UNKNOWNS)

---

**STAGE 2 — Build, Tooling, and Package Files**

Inspect:
- `backend/package.json` — runtime, scripts, all dependencies
- `frontend/package.json` — runtime, scripts, all dependencies
- `frontend/next.config.mjs` — rewrites, headers, image domains, experimental flags
- `frontend/jsconfig.json` — path aliases
- `frontend/eslint.config.mjs` — linting rules
- `frontend/postcss.config.mjs` — CSS processor config
- `frontend/components.json` — shadcn/Radix UI config
- `frontend/tsconfig.json` (if present) — indicates TypeScript migration

Record:
- Exact dependency names and versions (do not paraphrase)
- Detected scripts and what they invoke
- Path aliases that affect import resolution
- Tailwind version (confirm v4 vs v3 from postcss config and package.json)
- Any TypeScript presence — FACT if tsconfig exists, UNKNOWN if absent

---

**STAGE 3 — Entry Points and Middleware Chain**

Inspect:
- `backend/index.js` — full middleware stack order, route mounting, shutdown logic
- `frontend/src/middleware.js` — matcher path, auth logic, silent refresh, redirect rules
- `frontend/src/app/layout.jsx` — root layout, providers, font loading, metadata

Record:
- Exact middleware registration order in `backend/index.js`
- All mounted route prefixes (`app.use(...)`)
- Whether test routes are gated by environment check
- Silent refresh logic and the refresh endpoint it calls
- Route matcher patterns in `frontend/src/middleware.js`
- Provider stack in root layout

---

**STAGE 4 — Module and Feature Boundaries**

Inspect:
- `backend/routes/` — list all route files and their URL prefixes
- `backend/controllers/` — list all controller files
- `backend/services/` — list all service files
- `backend/use-cases/` — list all use-case files
- `backend/middleware/` — list all middleware files across all subdirectories
- `backend/validators/` — list all validator files
- `backend/errors/` — list all error class and constant files
- `frontend/src/app/` (recursive) — list all page.jsx, layout.jsx, loading.jsx files
- `frontend/src/features/` (recursive) — list feature folders and their hooks/components
- `frontend/src/components/` — list all component files
- `frontend/src/store/slices/` — list all slice files and describe their state shape
- `frontend/src/services/` — list all service files
- `frontend/src/hooks/` — list all hooks
- `frontend/src/__tests__/` — list setup/unit/integration files

Record:
- Implemented routes (path + HTTP method if determinable)
- Route groups and their guard status (public vs protected vs auth-only)
- Domain boundaries: which domains have routes, controllers, services, models
- Domains referenced in routes but missing a service or model (UNKNOWN)
- Redux slice names and their persisted keys

---

**STAGE 5 — Data Layer and Models**

Inspect:
- `backend/model/` — all model files
- `backend/config/connect-db.js` — connection logic
- Any Redis client configuration files
- Any Bull queue definition files (search in `services/` or `use-cases/`)

Record:
- Model names and key fields (do not reproduce full schemas; summarize)
- Relationship references (refs between models)
- Multer memory-storage/Cloudinary upload configuration if found; note any legacy GridFS dependency as unused/not on the current path
- Redis consumer and producer patterns (from Bull job definitions found)
- Database index definitions found in models (flag if none)

---

**STAGE 6 — Infrastructure, Environment, and Integrations**

Inspect:
- `backend/.env.example` — all environment variable keys and their groups
- `frontend/.env.example` — all frontend env variable keys
- `frontend/.env.local` — keys only (do NOT log values)
- `frontend/.env.production` — keys only (do NOT log values)
- `backend/config/cloudinary.js` — Cloudinary SDK initialization
- `backend/services/email/` — email service implementation
- Any Redis connection file
- `backend/package.json` scripts for seeding, migration, or deployment
- Root `.github/`, `.gitlab-ci.yml`, `Dockerfile`, `docker-compose.yml` (if present)

Record:
- All detected infrastructure integrations as FACTS with evidence files
- Missing integrations listed in constitution but not found in config (UNKNOWNS)
- CI/CD pipeline presence or confirmed absence
- Containerisation presence or confirmed absence
- Seeding scripts and their purpose
- Any environment-specific build targets

---

**STAGE 7 — Tests and Quality Gates**

Inspect:
- `backend/package.json` test script
- Any `*.test.js`, `*.spec.js`, `__tests__/` directories
- Any Jest, Vitest, Mocha, or similar config files
- `backend/postman/Heisen-Core-Kit.postman_collection.json` — number of requests
- `backend/postman/New-Starter-Kit.*` — legacy/template collection, not authoritative for HEISEN-CORE

Record:
- Whether an automated test framework is installed (FACT or UNKNOWN)
- Number of Postman requests available as a manual testing reference
- Coverage tooling, if any

---

#### SECTION 4 — ESCALATION RULES

Stop and request clarification before proceeding if:

1. You find evidence that contradicts the known context in Section 2 and the contradiction materially affects planning (e.g., TypeScript detected when none was expected).
2. You find a database migration system, monorepo tool (nx, turborepo, lerna), or containerisation configuration that was not disclosed in the constitution.
3. You find secrets or credentials in committed files (report the file path only, not the value).
4. You cannot read files in two or more sections of the discovery sequence.
5. You find a new major domain (a significant model + route + service group) not mentioned in the constitution.

---

#### SECTION 5 — DISCOVERY ARTIFACT FORMAT

Produce the complete artifact at `.specify/memory/discovery.md` using this exact structure:

```markdown
# HEISEN-CORE — Discovery Artifact
**Generated**: [ISO timestamp]
**Agent Access Model**: [list access capabilities confirmed in Preamble]
**Constitution Version**: [version from constitution.md]

---

## Access Conditions
[Confirmed access capabilities table]

---

## FACTS

### Workspace Layout
[Confirmed directory structure with evidence]

### Dependencies
#### Backend
[Exact name@version list]
#### Frontend
[Exact name@version list]

### Entry Points
[backend/index.js facts, frontend middleware.js facts, layout.jsx facts]

### API Routes
[Route prefix | HTTP methods | Auth required | Evidence file]

### Data Models
[Model name | Key fields (summary) | Refs | Evidence file]

### Infrastructure
[Service | Config file | Keys present (Y/N) | Notes]

### Auth Flow
[Fact-level description of token lifecycle, cookie names, refresh endpoint, middleware chain]

### Internationalisation
[Locales, message locations, i18n provider]

### CI/CD
[Confirmed or confirmed absent]

### Containerisation
[Confirmed or confirmed absent]

---

## INFERENCES

| ID | Claim | Evidence | Confidence | Notes |
|----|-------|----------|------------|-------|
| I-01 | ... | file/path | HIGH/MEDIUM/LOW | ... |

---

## UNKNOWNS

| ID | Unknown | Why it matters | Evidence needed |
|----|---------|----------------|-----------------|
| U-01 | ... | ... | ... |

---

## Constitution Compliance
[List any deviations found from the constitution. If fully compliant, state that.]

---

## Recommended Discovery Gaps to Resolve
[Ordered list of unknowns or low-confidence inferences that should be resolved before planning begins]
```

---

#### SECTION 6 — COMPLETION CRITERIA

The discovery run is complete when:

1. All seven discovery stages have been executed or documented as blocked.
2. Every claim is labelled as FACT, INFERENCE, or UNKNOWN.
3. Every INFERENCE has a confidence level.
4. Infrastructure integrations (database, Redis, Cloudinary, email) are documented with evidence.
5. The discovery artifact has been written to `.specify/memory/discovery.md`.
6. Any escalation conditions from Section 4 have been surfaced to the user.

Report your completion status to the user by listing:
- Stages completed
- Stages blocked (with reason)
- Escalation triggers found (if any)
- Path to the written discovery artifact
```
