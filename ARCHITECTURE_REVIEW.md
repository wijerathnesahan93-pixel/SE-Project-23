# LPF IntelliLearn: Architecture and Code Quality Review

**Review date:** 9 December 2026  
**Review type:** Static source and repository review of the current working tree  
**Verdict:** A useful modular-monolith foundation for a university project; **not ready for real student data or production deployment** until the high-priority access, session, storage, TLS, and bootstrap issues below are fixed.

## 1. Scope, evidence, and assumptions

The repository identifies the product as **LPF IntelliLearn**, a centralized learning and academic management platform. Its stack is a TypeScript/npm-workspaces monorepo with a Next.js 15 App Router web client, an Express 4 API, PostgreSQL through `pg`, a small shared TypeScript contracts package, local file storage, and a Google Gemini integration.

The API and schema indicate these actors and workflows:

- **Institute administrators:** users and parent/student relationships; academic years, terms, classes and subjects; attendance; institute profile; dashboards.
- **Teachers:** assignments, MCQ authoring, submissions and grading, marks, and learning materials.
- **Students:** assignments and MCQ attempts, coursework submission, results, attendance, materials, analytics, and an AI tutor.
- **Parents:** linked children, progress, attendance, reports, and notifications.

The schema header describes 33 tables and 99 user stories. Those referenced story documents are not present in the inspected repository, so that count and full requirement coverage cannot be independently verified. The README contains only the project name. No confirmed team size, delivery date, target deployment, availability target, retention policy, expected user count, privacy requirements, or disaster-recovery objectives were found. This review does not invent those values. It assumes a single institute and a student-scale first deployment because the code has one institute settings record and no explicit tenant boundary.

This is a source review, not a penetration test, runtime exercise, database migration, dependency vulnerability scan, or deployment review. I did not run the tests or build. The working tree contains numerous pre-existing modifications and new files; findings describe that working tree, which may differ from the committed or deployed version. In particular, the older security-audit markdown in the repository should be reconciled against the version actually deployed before treating it as current.

## 2. Executive architecture assessment

### Current style

The system is a **two-application modular monolith**: a Next.js presentation application and a single Express API process, with the API grouped into feature modules. Most API features follow a controller → service → repository pattern. The services contain business rules; repositories issue PostgreSQL SQL. This is an appropriate starting point for this domain and team context. There is no evidence that independently deployed microservices would pay for their operational cost. Microsoft’s architecture guidance describes the trade-offs between traditional N-tier applications and microservices; its microservices style assumes independent services, data ownership, and mature distributed-systems practices, which this project does not yet need ([Azure Architecture Center: Architecture styles](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles)).

The boundaries are helpful but incomplete. The API constructs singleton module instances at import time, most repositories import a process-wide `query` function, and the app/server setup, database, storage, and external AI dependencies are not wired through one composition root. Constructor injection exists in service and controller classes, but the concrete default instances still make isolation and replacement less explicit. Feature modules also share one schema and database, which is fine for a modular monolith if ownership and cross-module calls are kept deliberate.

### Assessment at a glance

| Area | Assessment | Evidence and consequence |
|---|---|---|
| Architecture choice | Appropriate | One web client, one API, one relational database, and cohesive academy workflows. Keep a modular monolith. |
| Separation of concerns | Good baseline, uneven | Feature modules separate routes/controllers/services/repositories; SQL is mostly concentrated in repositories, but this is not a strict rule and domain types are mostly DTOs/row objects. |
| Authorization | **Not production-ready** | Teacher assignment read operations do not consistently enforce assignment-level access. Student/parent access helpers show useful object-level checks elsewhere. |
| Authentication and sessions | **High risk** | Tokens are saved in browser localStorage and a JavaScript-readable cookie; API also accepts token query parameters; authorization cache can outlive a role or session change. |
| Data and storage security | **High risk** | `/uploads` is served as public static content, including storage used for coursework. Cloud TLS verification is disabled by default in database paths. |
| Database design | Promising foundation | Explicit FKs, unique constraints, checks and indexes exist; deletion cascades, integrity gaps, migration history, and transaction boundaries need a product-level review. |
| Testability | Partial | Services accept repositories in constructors and there are focused service tests. No database-backed integration or browser end-to-end coverage is evident. CI does not build the web app. |
| Operations | Early-stage | A CI workflow exists, but no deployment, monitoring, structured logging, migration promotion, backup, or recovery configuration is in the repository. |

### Recommendation

Continue with the two-app **modular monolith** and strengthen existing module boundaries. Do not add microservices, CQRS, event sourcing, a generic framework layer, or a pattern for every OOP concept. First establish authorization invariants, private file delivery, secure session handling, verified TLS, repeatable migrations, and reliable tests. Those address concrete risks and make the architecture safer without making the student team operate a distributed system.

## 3. Requirements and architectural fit

The observed feature set is broad for a group project: identity and four portals, academic structure, enrolments, attendance, assessment authoring and marking, reports, uploads, notifications, analytics, and third-party AI. This is a meaningful domain model, not a simple CRUD exercise. The current three-part structure—web, API, shared contracts—is understandable. The main scope risk is trying to complete every portal and every workflow before the security and core invariants are tested.

The schema declares password-reset tokens, but the current authentication router exposes no password reset operation. Confirm whether password recovery is a requirement; if it is, the database table alone does not complete it.

Recommended project baseline:

1. Make the university requirements traceable to roles, user stories, API operations, database constraints, and tests. Resolve which of the 99 claimed user stories are in the assessed release.
2. Record explicit non-functional decisions: data sensitivity and retention; expected active users and peak concurrency; availability and backup recovery; supported file types and limits; privacy/consent rules for minors; and whether deployment is a demo, pilot, or real institution.
3. Choose a first vertical slice—login, academic assignment, student attempt, teacher grade, and parent read access—and secure it end-to-end before expanding feature breadth.

Missing requirements are a material uncertainty, not evidence of a code defect. In particular, deployment topology, multi-institute tenancy, legal/privacy obligations, and expected scale remain unknown. The single-institute assumption is visible in the one institute-settings model and absence of a tenant key; if multi-institute SaaS is in scope, tenant identity and row-level isolation must be designed before onboarding a second institute.

## 4. Recommended folder structure

The current monorepo is a reasonable shape. Keep it recognizable; standardize the module contents and add runtime validation, migrations, and test layers where useful.

```text
apps/
  web/
    app/                         # Next routes, layouts, role portals
    features/                    # UI flows by domain: assignments, attendance, etc.
    components/                  # Shared presentation components only
    lib/                          # API client, auth presentation helpers
    tests/                        # Browser tests and UI-focused tests
  api/
    src/
      app.ts                      # Express app/middleware/router composition
      server.ts                   # Process start, shutdown, readiness
      config/                     # Validated environment configuration
      platform/
        db/                       # Pool, transaction helper, migrations
        storage/                  # Storage port and local implementation
        observability/            # Logger, request IDs, metrics hooks
      middleware/                 # Authentication, authorization, validation, errors
      modules/
        assignments/
          assignments.routes.ts
          assignments.controller.ts
          assignments.schemas.ts  # Runtime request/response validation
          assignments.service.ts  # Use cases and business invariants
          assignments.repository.ts
          assignments.types.ts    # Local domain/row types
          assignments.test.ts
        attendance/
        academics/
        identity/
        parents/
        materials/
        analytics/
      integrations/
        gemini/                   # External provider adapter
      migrations/                 # Ordered, versioned, reversible where feasible
      test/
        integration/              # API + PostgreSQL tests
packages/
  shared/
    src/                          # Stable API-facing types and shared pure utilities
```

### Module responsibilities and communication

- Routes declare HTTP verbs, schemas, and coarse role permission. Controllers translate HTTP requests to use-case inputs and shape HTTP responses; they should not contain SQL or business policy.
- Services own use cases and business invariants: “this teacher may grade this assignment,” “this parent is linked to this student,” or “a student cannot submit after the deadline.” Pass the authenticated actor explicitly.
- Repositories own SQL and persistence mapping. Use parameterized queries, bounded list queries, and transaction-aware repository methods.
- Runtime schemas validate untrusted HTTP input before services receive it. TypeScript interfaces alone do not validate JSON at runtime.
- `packages/shared` should contain stable wire contracts and pure cross-app utilities. Avoid moving internal database row shapes or server-only code into this package.
- External AI and storage implementations should be reached through narrow ports when there is a real need to substitute or test them. Keep local storage as the initial implementation if the product is a local demo.

Naming: TypeScript files and variables in `camelCase`, React components/types in `PascalCase`, PostgreSQL identifiers in `snake_case`; use consistent kebab-case module directory names or consistent domain names. Pick one rule for filename casing and keep API names stable under `/api/v1`.

## 5. OOP and SOLID review

The code uses classes for services, repositories, controllers, and application errors, but does not need to turn every table into a class. OOP is useful here when it makes domain rules explicit and dependencies replaceable; plain typed records are appropriate for API payloads and database rows.

### OOP concepts

| Concept | Practical use here | Current evidence / example | Common mistake | How to verify |
|---|---|---|---|---|
| Encapsulation | Keep assignment, attendance, and relationship invariants inside use cases, not scattered across pages and SQL callers. | `ParentService` centralizes the parent-child link check; `AttendanceService` computes and validates attendance workflows. | Public mutable domain state or duplicating a check in the UI and assuming it is secure. | Call the service/API directly with invalid states and check that the invariant is still enforced. |
| Abstraction | Hide SQL or an external provider behind a small interface where it aids testing or substitution. | `StudentAssignmentsRepository` is injected into `StudentAssignmentsService`; the storage class advertises a future storage seam but is currently concrete. | Creating broad interfaces with one implementation and no consumer benefit. | Unit-test a service with a fake repository; inspect whether callers depend on SQL details. |
| Inheritance | Share true “is-a” behavior only. | `AppError` subclasses extend `Error`; `BaseController` factors response and async-forwarding mechanics. | Deep controller/entity hierarchies or inheritance used to share unrelated behavior. | Verify each subtype can substitute for its base without surprising behavior; keep inheritance shallow. |
| Polymorphism | Select among genuinely different policies/providers behind one contract. | There is little current runtime polymorphism, and none is required for the initial single local-storage or grading flow. | Add factories/strategies just to demonstrate OOP. | Add a second real implementation/policy before introducing a selection abstraction. |
| Composition | Assemble a use case from services and dependencies. | Services receive repositories in constructors. E.g. `new AttendanceService(attendanceRepository)`. | Hidden global dependencies that make tests and startup configuration unpredictable. | Instantiate the service with a fake in a unit test; keep production wiring in one app composition root. |

### SOLID matrix

| Principle | Meaning and relevant application | Current status / practical example | Common mistake and verification |
|---|---|---|---|
| **S — Single Responsibility** | A module/class should change for one coherent reason. Keep HTTP mapping, business rules, and SQL in controller, service, and repository respectively. | Generally followed in the API feature modules. Some services carry many workflow and response-formatting responsibilities; split only when a real reason to change/test separately emerges. | “One class per method” fragmentation or a service that mixes policy, persistence, formatting, and provider calls. Verify that changing an HTTP response does not require SQL edits and that domain rules have one authoritative home. |
| **O — Open/Closed** | Extend variable behavior through a clear seam when change is expected; do not pre-build every possible extension. | The service/repository seams help. A `GradingPolicy` strategy is justified only if assessment types or grading rules are actually expected to grow. | A factory/strategy switch for one fixed case. Verify a new supported grading policy can be added without editing unrelated workflows; otherwise keep direct code. |
| **L — Liskov Substitution** | Any subtype must preserve the promises of its parent contract. | `AppError` subclasses are a small, reasonable inheritance use. There is no broad hierarchy of business entities to assess. | Subclasses that override behavior with incompatible assumptions or catch-all inheritance. Verify error middleware can treat all `AppError` types consistently and that inheritance remains shallow. |
| **I — Interface Segregation** | A caller should not depend on operations it never uses. | Feature repositories are already smaller than a single global data-access object. Keep ports use-case focused; do not add every possible method to a universal repository. | “God interfaces” with dozens of unrelated methods. Verify each consumer uses only a cohesive slice and fakes remain small. |
| **D — Dependency Inversion** | High-level business policy should not be tied to low-level infrastructure details. | Partial: services accept concrete repository classes; repositories import a global `query`; module singletons are created during import. Constructor injection is a good start. | Interfaces for every class, or a service importing `pg`/Express directly. Verify a service can run with a fake repo and app construction can inject config, pool, storage, and Gemini adapters. |

Before implementing a new pattern, ask whether the requirement creates a second real policy or provider, or a test seam that is currently painful. Otherwise prefer straightforward functions and classes.

## 6. Pattern recommendations

| Pattern | Status | Where and why | Complexity check |
|---|---|---|---|
| Feature modules + Controller / Service / Repository | **Keep** | Existing API structure gives a familiar boundary between HTTP, rules, and SQL. | Essential structure already in use; avoid adding another layer without a reason. |
| Dependency injection / composition root | **Keep and improve** | Construct Express app, pool, repositories, services, and external adapters in one place; makes tests and configuration explicit. | Manual constructor injection is enough. No DI framework needed for this project. |
| Repository | **Keep** | Keeps parameterized PostgreSQL operations out of controllers and services. | Avoid generic CRUD abstractions that obscure joins and transactions. |
| Strategy | **Optional** | Grading or file-storage policy only when multiple materially different policies/providers are supported. | Currently one Gemini provider and local filesystem; do not add a provider registry early. |
| Adapter | **Optional** | Wrap Gemini’s HTTP protocol and a future object-storage API behind application-owned interfaces. | Useful for vendor change, retries, privacy controls, and testing; not needed as a generic framework today. |
| Observer / event-driven | **Later** | Notifications, audit side effects, or expensive report generation if they must be asynchronous and resilient. | A synchronous database transaction is simpler now. If events become necessary, start with a transactional outbox, not in-process fire-and-forget listeners. |
| Factory | **Usually unnecessary** | Use only if selecting among multiple construction variants based on a real configuration. | One `new` per module is clearer. |
| Singleton | **Limit to infrastructure** | One PostgreSQL pool per process is normal. | Avoid process-global domain services or caches as hidden shared state; in-memory state breaks cross-instance consistency. |
| Builder | **Unnecessary now** | No evidence of complex immutable object construction. | Plain typed object literals are clearer. |
| State | **Optional later** | Assignment/submission lifecycle if transitions become numerous and have strong invariants. | Today explicit status fields and service validation are likely simpler. |

## 7. Database and API architecture

### Database

The schema broadly normalizes the domain into identity, enrollment/link, assignment/submission, and attendance tables, with intentional denormalized JSON for generated report snapshots. It has useful relational foundations: primary keys, foreign keys, role/status checks, natural uniqueness rules such as parent/student links and attendance per student/day, and indexes for common joins and filters. This is stronger than leaving integrity entirely to the UI. Document which snapshot/report fields are historical source-of-truth and which are derived.

Areas to tighten:

- Review delete behavior against academic retention. Several tables cascade from users and assignments; deleting a person can erase attendance, submissions, marks, or audit context. Prefer deactivation/anonymization and retention policy where records must remain.
- Add domain checks where they encode hard invariants: date ranges (`end_date >= start_date`), non-negative scores, valid max-mark relationships, and consistent status transitions. Avoid relying on cross-row `CHECK` rules PostgreSQL cannot enforce.
- Make multi-row updates atomic. For example, user status updates, session revocation, and audit-log insertion are issued as separate queries in `UsersRepository`; partial success can leave state changed without the corresponding audit event.
- The central `query()` helper retries any transiently failing SQL operation. Retrying an insert/update after an uncertain connection outcome can duplicate effects unless the operation is idempotent. Limit automatic retries to safe reads or use explicit idempotency and transaction-aware retry rules.
- Replace the one-shot schema script as the change-management mechanism with ordered, tracked migrations. `CREATE TABLE IF NOT EXISTS` is useful for bootstrap but does not evolve an existing table when a column or constraint changes. Avoid schema/index mutation at application startup.
- `enable_rls.ts` enables RLS on all discovered tables but creates no policies. Enabling RLS without a planned policy set can block ordinary app roles, while a privileged/bypass role may bypass it. Do not run it as a blanket “security fix”; define policies, application DB role, and tests together. For the single-institute model, RLS may not be needed as a primary boundary if server authorization is correct.
- Keep secrets and deployment config out of code; fail startup on missing required production settings rather than silently defaulting to local credentials.

### API

The `/api/v1` prefix is already a sensible explicit version. Success/error envelopes are partly standardized by `BaseController` and `errorHandler`, and the use of PostgreSQL positional parameters is common in repositories. Continue with allowlisted sort/filter fields, validated pagination limits, and explicit actor context in service operations. Add contract schemas and document endpoints, permissions, error codes, and upload limits.

Keep authorization at two levels: route middleware for broad role/function access, and service/repository-scoped object access for each referenced assignment, student, child, file, or report. A role check alone does not prove access to a particular record.

## 8. Critical findings and security assessment

Security was assessed against the current [OWASP Top 10:2025](https://top10.owasp.org/) and [OWASP ASVS 5.0.0](https://asvs.owasp.org/), as a guide for review—not as a certification or claim of compliance. The relevant API risk is [OWASP API1:2023 Broken Object Level Authorization](https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/), which recommends checking every client-supplied object identifier against the requesting actor.

| ID / severity | Evidence and real-world consequence | Recommended action / priority |
|---|---|---|
| **SEC-01 — High: assignment-level authorization missing on teacher read paths** | `teacherAssignments.routes.ts:8,16-43` allows TEACHER or ADMIN across the router. `teacherAssignments.service.ts:223,300,367,433,537` fetches assignment details, answer keys, submissions/files, or analytics by ID without passing/validating the teacher principal. A teacher who obtains/guesses another assignment ID may read answer keys, student names/emails, submissions, or analytics. | **P0, before any shared data.** Pass the authenticated principal into every read use case. Enforce ownership/teaching assignment in the service and preferably constrain SQL by actor scope. Make admin access explicit. Add negative tests for each read route and teacher-to-teacher isolation. |
| **SEC-02 — High: coursework and uploads are publicly served** | `server.ts:88-91` mounts `express.static` on `/uploads` before routes and without authentication. The storage service saves coursework under that root and returns public `/uploads/...` URLs. Anyone with a URL can retrieve uploaded material directly; coursework may contain student-identifying information or assessment work. | **P0.** Store private files outside the public web root. Serve sensitive files through an authenticated download handler that checks parent/student/teacher relationship for each object, or use short-lived signed URLs. Validate extension, MIME and file signature; enforce per-user size/quota; use random storage keys; consider malware scanning for real deployment. Keep intentionally public course materials in a separate public bucket. |
| **SEC-03 — High: bearer token is exposed to browser script and URLs** | `apps/web/lib/auth.ts:30-32` persists the token in localStorage and writes a JavaScript-created `lpf_auth_token` cookie. `auth.middleware.ts:62-64` also accepts `?token=`. This increases token theft exposure to XSS, leaves URL tokens in histories/logs/referrers, and negates the API HttpOnly cookie's protection because the frontend exposes the same credential through other channels. Role cookies are user-controlled and must never authorize data access. | **P0.** Remove query-token authentication. Prefer a single Secure, HttpOnly, SameSite cookie session (with CSRF protection/origin checks for state-changing requests), ideally via a same-origin web/API boundary. Stop writing auth tokens to localStorage and stop duplicating the token in script-readable cookies. Keep UI role checks as navigation only. |
| **SEC-04 — High: database TLS certificate verification is disabled** | `apps/api/src/db/index.ts:40` sets cloud `rejectUnauthorized` to `false` unless an env flag is explicitly true. `migrate.ts:31` and `enable_rls.ts:17` use `rejectUnauthorized: false` unconditionally for cloud connections. This permits a network intermediary with a forged certificate to impersonate the database endpoint. | **P0 for cloud deployment.** Require TLS certificate verification by default; use the provider CA bundle when needed. Make insecure mode impossible in production startup and migration commands. Verify the actual provider connection instructions. |
| **SEC-05 — High: migration provisions known demo credentials** | `apps/api/src/db/migrate.ts:157-160` seeds admin, teacher, student, and parent accounts with fixed, predictable passwords and re-updates those password hashes when rerun. If this migration is run against a live database, a known admin credential is created/reset. | **P0 before production.** Separate demo seed data from schema migration, guard it to an explicit local/dev environment, and make production migration fail if demo seeding is requested. Provision the first admin through a one-time, audited bootstrap flow and force credential rotation. |
| **SEC-06 — High: account and token data stored in persistent browser storage** | The token and user object are stored in localStorage (`auth.ts:30-31`); `api.ts:140-143,243` persists successful GET responses. This can expose marks, attendance, messages, and other records on shared devices or after XSS. The client clears some portal cache on account changes, but that is not a data-protection boundary. | **P1.** Remove token from localStorage as above. Keep sensitive API responses in memory with short TTLs or opt them out of persistence. Clear all account-scoped cache on logout and define which records are safe to cache offline. |
| **SEC-07 — Medium/High: session and role revocation can be stale** | JWTs last seven days and embed the role. `auth.middleware.ts:32,104` caches session activity/revocation for 15 minutes in a process-local map and does not reload current role. The cache cannot be invalidated across multiple API instances; user role changes do not appear to trigger session revocation. A downgraded user may retain old permissions until token expiry, and revocation can lag. | **P1.** Decide and document revocation freshness. Revoke sessions and invalidate on role/password/security changes; compare active account/role on refresh or use short-lived access tokens plus rotating refresh sessions. For multiple instances use shared session state or accept and bound a deliberate cache window. |
| **SEC-08 — Medium: RLS helper enables policies that do not exist** | `enable_rls.ts` loops over every public table and enables RLS, but defines no `CREATE POLICY` rules. Its success output says security-advisor issues are resolved, which is not demonstrated by the code. Operationally this may deny app access or provide no protection if the DB role bypasses RLS. | **P1 before invoking the script.** Remove the blanket script or pair it with explicit role-specific policies and tests. Document the privileges of the runtime and migration DB accounts. |
| **SEC-09 — Medium: oversized requests and per-process throttles** | Express accepts JSON and URL-encoded bodies up to 50 MB globally. Login and general limits use in-memory Maps; counts reset per process and do not coordinate across instances. Large bodies and high-cardinality IP traffic can consume memory, and rate limits weaken when horizontally scaled. | **P1.** Set small JSON defaults and separate, justified upload limits; stream files rather than base64 through JSON. Use a shared rate limiter at the edge or Redis for production; rate-limit expensive AI, login, and export operations separately. Bound upload quotas and list results. |
| **SEC-10 — Medium: production error responses may include internal details** | Central error middleware hides a production 500 message but still returns `err.details`; logs contain request URL and error text. This can disclose validation, SQL, or object details and query tokens. | **P1.** Return only allowlisted public error fields. Log structured request IDs and sanitized paths; redact authorization, cookies, query strings, student identifiers and provider responses. Keep stack traces/details in controlled server logs. |
| **SEC-11 — Medium: multi-step writes and retries can break audit/data consistency** | User status, session revocation and audit-log writes are separate `query()` calls. The global query wrapper retries all errors classified as transient, including mutations. A partial failure or ambiguous network failure can yield a changed user without audit, or repeat a mutation. | **P1.** Put related changes and audit record in one PostgreSQL transaction using one checked-out client. Retry only when the transaction outcome is known safe; add idempotency keys for repeated external requests. |
| **SEC-12 — Medium: input contracts and product requirements are not executable** | Controllers largely pass `req.body` or query-string values into services; TypeScript types do not validate HTTP JSON at runtime. There is no API contract/OpenAPI file evident, and referenced requirement stories are absent. Invalid combinations can bypass expected invariants or cause inconsistent errors. | **P1.** Add runtime schemas per operation (for example Zod or an equivalent), strict allowlists and limits, and map validation errors to a stable 400 envelope. Trace acceptance criteria to API and database tests. |

### Positive controls observed (limited claims)

- Backend routes generally apply `requireAuth` and role checks; several modules apply router-wide controls.
- The parent service explicitly checks parent/student linkage, and student context resolution uses the logged-in student ID for student-role requests.
- Many repository SQL statements use parameter binding. This lowers SQL injection risk in those statements, but does not prove every query is safe.
- Passwords are hashed with bcryptjs at cost 10 in observed login/user creation code. OWASP lists bcrypt work factor 10 or greater as an acceptable legacy-compatible option; for a new production system, consider Argon2id and benchmark the chosen parameters ([OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)).
- The server sets some baseline headers and CORS uses an explicit origin allowlist. Production TLS, CSRF, complete headers/CSP, and deployment proxy behavior still need verification.

The Next.js middleware checks cookies and portal roles for navigation, but its role cookie is supplied by the browser. Treat that middleware as a UX gate; the API remains the authorization boundary. The [Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication) likewise warns that UI restrictions alone are not sufficient and authorization must be checked at the data/action boundary.

### OWASP mapping

The strongest observed gaps map to OWASP Top 10:2025 **A01 Broken Access Control** (SEC-01/02), **A02 Security Misconfiguration** (SEC-04/05/08), **A04 Cryptographic Failures** (SEC-04), **A06 Insecure Design** (session/file-access assumptions), **A07 Authentication Failures** (SEC-03/07), **A09 Security Logging and Alerting Failures** (SEC-10), and **A10 Mishandling of Exceptional Conditions** (SEC-11). This is a risk mapping only, not a compliance result. Use ASVS 5.0.0 as a verification checklist for the pilot; do not claim ASVS conformance until each chosen requirement has evidence.

## 9. Testing and quality assurance

The API has tests for selected service rules, MCQ behavior, storage filename handling, and parent access. This demonstrates testable service seams, but coverage is not broad enough to support the security claims in the older audit document. The test suite appears focused on unit-level service behavior with fakes; no real PostgreSQL integration suite, full HTTP middleware tests, browser end-to-end suite, or authorization matrix is evident. CI runs API tests and typechecking and builds the API, but does not build the Next.js app. I did not execute the workflow.

Recommended test pyramid:

1. **Unit:** pure calculations and service policies (deadline, grading, attendance, parent/teacher/student access). Fake repositories, but test denied access as carefully as allowed access.
2. **Integration:** Express routes + real disposable PostgreSQL schema. Cover constraints, transaction rollback, migrations, session revocation, upload authorization, and repository query behavior.
3. **API contract/security:** test each role against each endpoint and object ownership boundary. Include ID substitution, modified role cookies, query tokens, expired/revoked sessions, oversized inputs, invalid states, and direct unauthenticated `/uploads` attempts.
4. **End-to-end:** one vertical path per portal using a seeded isolated database and browser automation. Cover login, assignment attempt, grading, parent-child access, attendance, and logout.
5. **Regression:** preserve failing examples for every security incident and schema migration.

In CI, build both web and API, typecheck shared/web/API, run unit and integration tests, lint/format, and scan dependencies. Use ephemeral DB services and never rely on developer data. Coverage should identify untested critical policy branches, not serve as a blanket percentage target. Pull requests should include reviewer ownership, migration review, and evidence for sensitive authorization changes.

## 10. Performance, reliability, and scale

For a single academy or demo load, PostgreSQL, one Express API, and a small pool are adequate. Existing indexes and bounded examples (for instance, recent logs) show attention to common query patterns. No production workload numbers or query plans are available, so claims about scale cannot be made.

Before increasing capacity:

- Inspect slow-query timings and `EXPLAIN (ANALYZE, BUFFERS)` for dashboards, report generation, and assignment listings using representative data. Check that indexes match filter and sort predicates and avoid excessive indexes on write-heavy tables.
- Paginate every list server-side with a hard maximum; avoid fetching an entire class/term and filtering in memory.
- Keep heavy report exports, bulk attendance, and AI calls bounded. Add per-user quotas and timeouts. Consider a worker/queue only when measured latency or reliability needs justify it.
- Local in-memory API cache, token cache, rate-limit maps, and process-local state are single-instance optimizations. They do not share invalidations and reset on restart; move shared security state to PostgreSQL/Redis or remove the cache before multi-instance deployment.
- Use health/readiness distinction and graceful shutdown. Current startup listens before awaiting database warm-up and warm-up failures are logged/swallowed; readiness should fail when required dependencies are unavailable.
- Add request correlation IDs, structured logs, database pool metrics, dependency latency/error metrics, and alerts. Avoid logging raw SQL/user data and tokens.
- The Express production guide recommends TLS, secure cookie settings, brute-force controls, and dependency maintenance; review its checklist as part of release readiness ([Express production security guidance](https://expressjs.com/en/advanced/best-practice-security/)).

## 11. Diagrams

These diagrams model the source-visible system. The deployment view is a **logical topology**, not a claim about an existing production environment.

### 11.1 System context

```mermaid
flowchart LR
  Admin[Institute administrator]
  Teacher[Teacher]
  Student[Student]
  Parent[Parent / guardian]
  System[LPF IntelliLearn]
  DB[(PostgreSQL)]
  Files[(Local upload storage)]
  Gemini[Google Gemini API]
  Admin -->|Manage institute and academic records| System
  Teacher -->|Assignments, materials, marks| System
  Student -->|Learning, assessments, attendance| System
  Parent -->|Linked child progress and reports| System
  System --> DB
  System --> Files
  System -->|Tutoring prompt and history| Gemini
```

### 11.2 High-level architecture

```mermaid
flowchart TB
  Browser[Browser / role portals]
  Next[Next.js App Router<br/>apps/web]
  Api[Express API<br/>/api/v1]
  Shared[Shared TypeScript contracts]
  Modules[Feature modules<br/>auth, academics, attendance,<br/>assignments, marks, materials,<br/>parent, analytics, AI]
  Pool[PostgreSQL pool + query helper]
  PG[(PostgreSQL schema)]
  Storage[StorageService<br/>local filesystem]
  Gemini[Gemini HTTPS adapter]
  Browser --> Next
  Browser -->|fetch API requests| Api
  Next -. shared types .-> Shared
  Api -. shared types .-> Shared
  Api --> Modules
  Modules --> Pool --> PG
  Modules --> Storage
  Modules --> Gemini
```

### 11.3 Component diagram

```mermaid
flowchart LR
  subgraph Web[apps/web]
    Pages[App Router pages and layouts]
    UI[Role and shared components]
    Client[lib/api.ts + auth helpers]
    Pages --> UI
    Pages --> Client
  end
  subgraph API[apps/api]
    Middleware[Auth, role, rate-limit, error middleware]
    Routes[Versioned Express routers]
    Controllers[Transport controllers]
    Services[Use-case services]
    Repos[PostgreSQL repositories]
    Integrations[Storage and Gemini services]
    Middleware --> Routes --> Controllers --> Services
    Services --> Repos
    Services --> Integrations
  end
  Client --> Middleware
  Repos --> DB[(PostgreSQL)]
  Integrations --> FS[(Uploads directory)]
  Integrations --> AI[Gemini API]
```

### 11.4 Class/domain model (conceptual)

The code primarily uses typed rows/DTOs rather than a rich entity-object model. This diagram shows the relationships that the schema and use cases imply; it is not a claim that every box exists as a runtime class.

```mermaid
classDiagram
  class User {
    +id: string
    +email: string
    +role: UserRole
    +isActive: boolean
  }
  class ParentStudentLink
  class StudentGroupAssignment
  class AcademicGroup
  class AcademicYear
  class AcademicTerm
  class Subject
  class SubjectEnrollment
  class Assignment {
    +type: MCQ | ESSAY
    +deadline: Date
    +isPublished: boolean
  }
  class Submission {
    +status: string
    +finalScore: number
  }
  class AttendanceRecord {
    +date: Date
    +status: PRESENT | ABSENT
  }
  User "1" --> "0..*" ParentStudentLink : parent
  User "1" --> "0..*" ParentStudentLink : student
  User "1" --> "0..*" StudentGroupAssignment : student
  AcademicGroup "1" --> "0..*" StudentGroupAssignment
  AcademicYear "1" --> "0..*" StudentGroupAssignment
  AcademicYear "1" --> "0..*" AcademicTerm
  User "1" --> "0..*" SubjectEnrollment : student
  Subject "1" --> "0..*" SubjectEnrollment
  Subject "1" --> "0..*" Assignment
  AcademicGroup "1" --> "0..*" Assignment
  User "1" --> "0..*" Assignment : teacher/creator
  Assignment "1" --> "0..*" Submission
  User "1" --> "0..*" Submission : student
  User "1" --> "0..*" AttendanceRecord : student
```

### 11.5 Entity relationship diagram (simplified from schema)

```mermaid
erDiagram
  USERS ||--o{ USER_SESSIONS : has
  USERS ||--o{ PARENT_STUDENT_LINKS : parent
  USERS ||--o{ PARENT_STUDENT_LINKS : child
  USERS ||--o{ STUDENT_GROUP_ASSIGNMENTS : enrolled
  ACADEMIC_GROUPS ||--o{ STUDENT_GROUP_ASSIGNMENTS : includes
  ACADEMIC_YEARS ||--o{ STUDENT_GROUP_ASSIGNMENTS : for
  ACADEMIC_YEARS ||--o{ ACADEMIC_TERMS : contains
  ACADEMIC_GROUPS ||--o{ ASSIGNMENTS : targets
  SUBJECTS ||--o{ ASSIGNMENTS : covers
  USERS ||--o{ ASSIGNMENTS : creates
  ASSIGNMENTS ||--o{ SUBMISSIONS : receives
  USERS ||--o{ SUBMISSIONS : submits
  USERS ||--o{ ATTENDANCE_RECORDS : has
  USERS ||--o{ SUBJECT_ENROLLMENTS : takes
  SUBJECTS ||--o{ SUBJECT_ENROLLMENTS : offers
  USERS {
    varchar id PK
    varchar email UK
    varchar role
    boolean is_active
  }
  PARENT_STUDENT_LINKS {
    varchar id PK
    varchar parent_id FK
    varchar student_id FK
  }
  ACADEMIC_GROUPS {
    varchar id PK
    varchar academic_level_id FK
    varchar custom_name
  }
  SUBJECTS {
    varchar id PK
    varchar code UK
    varchar name
  }
  ASSIGNMENTS {
    varchar id PK
    varchar subject_id FK
    varchar academic_group_id FK
    varchar created_by FK
    varchar assignment_type
    timestamp deadline
  }
  SUBMISSIONS {
    varchar id PK
    varchar assignment_id FK
    varchar student_id FK
    varchar status
  }
  ATTENDANCE_RECORDS {
    varchar id PK
    varchar student_id FK
    date date
    varchar status
  }
```

### 11.6 Sequence diagram: student MCQ attempt

```mermaid
sequenceDiagram
  actor Student
  participant Web as Next.js student page
  participant API as Express API
  participant Auth as Auth/role middleware
  participant C as StudentAssignmentsController
  participant S as StudentAssignmentsService
  participant R as StudentAssignmentsRepository
  participant DB as PostgreSQL
  Student->>Web: Open assignment and submit answers
  Web->>API: POST /api/v1/student/assignments/:id/mcq-submit
  API->>Auth: Verify session and STUDENT role
  Auth-->>API: Authenticated principal
  API->>C: Route request
  C->>C: Resolve student ID from principal
  C->>S: submitMcq(assignmentId, studentId, answers)
  S->>R: Validate assignment, enrollment, deadline and attempt state
  R->>DB: Read assignment/enrollment/submission state
  DB-->>R: Current records
  S->>R: Persist answers and result
  R->>DB: Persist submission and answers in a transaction
  DB-->>R: Submission result
  R-->>S: Saved result
  S-->>C: Result DTO
  C-->>Web: Standard API response
```

### 11.7 Sequence diagram: parent reads child dashboard

```mermaid
sequenceDiagram
  actor Parent
  participant Web as Next.js parent page
  participant API as Express API
  participant Auth as Auth/role middleware
  participant C as ParentController
  participant S as ParentService
  participant R as ParentRepository
  participant DB as PostgreSQL
  Parent->>Web: Open a linked child's dashboard
  Web->>API: GET /api/v1/parent/children/:studentId/dashboard
  API->>Auth: Verify session and PARENT role
  Auth-->>API: Authenticated parent principal
  API->>C: Route request
  C->>S: getChildDashboard(parentId, studentId)
  S->>R: isParentLinkedToStudent(parentId, studentId)
  R->>DB: Check parent_student_links
  DB-->>R: Link exists / absent
  alt Linked
    S->>R: Fetch child dashboard records
    R->>DB: Read academic, marks and attendance data
    DB-->>R: Dashboard rows
    S-->>C: Dashboard DTO
    C-->>Web: 200 response
  else Not linked
    S-->>C: ForbiddenError
    C-->>Web: 403 response
  end
```

### 11.8 Deployment diagram (logical, target not confirmed)

```mermaid
flowchart TB
  Browser[User browser]
  Web[Next.js web process<br/>port 3000 in dev]
  Api[Express API process<br/>port 4000 in dev]
  DB[(PostgreSQL server<br/>local or configured cloud DB)]
  Volume[(API upload volume<br/>current local StorageService)]
  Gemini[Google Generative Language API]
  Browser -->|HTTPS in production / HTTP in local dev| Web
  Browser -->|versioned API requests| Api
  Api -->|TLS with certificate verification required| DB
  Api --> Volume
  Api -->|HTTPS| Gemini
```

Production needs a confirmed network topology, TLS termination, secret manager, private file storage, database backup/restore plan, health checks, and a migration release process. No deployment manifests or infrastructure-as-code were found, so none is assumed above.

## 12. Industry practices and maintainability

### Code quality

- Keep KISS/YAGNI as constraints: finish policies and validation before adding architecture frameworks. Avoid business rules duplicated between React pages and services.
- Preserve a clear data-flow direction: HTTP → controller → use case → repository/provider; do not let UI or service code issue SQL.
- Avoid `any` at trust boundaries. Validate requests and external AI responses, then map to internal types.
- Use domain-specific names for statuses and ID fields. Avoid fabricated fallback values for real records (for example, generated check-in times or placeholder identifiers) in production APIs; return `null` or explicit demo data instead.
- Add an architecture decision record for authentication, file access, tenant assumptions, schema migration, and AI data handling.

### Git, review, and delivery

The current CI workflow is a useful starting point but should build `@lpf/web` too, and should run the full integration/authorization suite. Require pull requests for shared branches, small domain-focused changes, migration review, and at least one reviewer for access-control and schema changes. Keep environment config in a validated schema; `.env.example` is suitable as a placeholder, while actual secrets belong in an environment secret store. Use a lockfile and update dependencies through reviewed, automated PRs.

### Logging and monitoring

Replace ad hoc `console` output with structured logs and correlation IDs. Track request latency/status, database pool exhaustion/timeouts, upload rejections, authentication failures, rate-limit events, and Gemini latency/quota. Alert on repeated authorization denials, unusual login failures, and storage growth. Keep personal and student records out of logs and external AI prompts unless the privacy policy explicitly permits their use.

## 13. Prioritized improvement roadmap

### P0 — before a shared-data pilot

1. Fix teacher object-level authorization on every assignment read/write/download path and add negative cross-teacher tests.
2. Make student coursework and other private uploads non-public; add per-object authorization on downloads and validate/quota uploads.
3. Remove query-string token support and browser-readable token storage. Use one secure session design with CSRF/origin defenses.
4. Enforce TLS certificate verification in runtime and all migration/maintenance tools.
5. Remove demo-account creation/password reset from production migrations; add a guarded bootstrap process.
6. Reconcile the older security report against current committed/deployed code and ensure all P0 issues are reviewed on that exact revision.

### P1 — before production or real student records

1. Make session revocation and role changes effective promptly across API instances.
2. Add runtime request schemas, strict size/pagination limits, and policy-specific rate limiting.
3. Make user/security/audit mutations transactional; constrain mutation retries to safe operations.
4. Replace schema bootstrap with ordered migrations and decide whether RLS is needed; if used, define and test policies.
5. Add PostgreSQL integration tests, API role/object authorization matrix tests, and parent/student/teacher end-to-end tests.
6. Build the web app in CI; add lint, dependency scanning, structured logs, health/readiness, and graceful shutdown.
7. Adopt retention rules for grades, attendance, audit logs, sessions, and deleted users.

### P2 — as usage and product requirements justify

1. Add background jobs for slow reports, exports, or AI workflows if measured latency requires them.
2. Move file storage to private object storage if deployed beyond a single host; use signed access or authenticated proxy downloads.
3. Add shared cache/rate-limit infrastructure only when running multiple API instances or when measurements show need.
4. Add API documentation/version deprecation policies and operational dashboards/alerts.
5. Revisit domain module boundaries if multiple teams begin changing them independently; split services only when independent ownership/deployment or scale is demonstrated.

## 14. Industry readiness score

**Score: 46 / 100** for a real product handling student data. This is a transparent reviewer estimate based on repository evidence, not a formal certification.

| Category | Points | Reason |
|---|---:|---|
| Architecture and separation | 12 / 15 | Appropriate monorepo and feature layers; global construction and process-wide dependencies weaken boundaries. |
| Modularity and maintainability | 8 / 10 | Feature modules and shared types exist; service scope and runtime contract validation need improvement. |
| Data model and integrity | 6 / 10 | Good relational constraints/indexes; retention, migrations, and atomic audit updates need work. |
| Security | 5 / 20 | Several useful controls exist, offset by confirmed BOLA, public private uploads, exposed tokens, insecure TLS defaults, and demo credentials. |
| Testing and quality gates | 5 / 15 | Some meaningful service tests and CI exist; weak integration/e2e scope and web build omission. |
| Performance and reliability | 5 / 10 | PostgreSQL/indexes and small caches are reasonable; 50 MB parser limit, process-local controls, and startup/readiness gaps. |
| Operations and delivery | 3 / 10 | CI exists; no confirmed deployment, monitoring, backup, or migration release practice. |
| Requirements and documentation | 2 / 10 | Project title and schema comments exist; user stories, NFRs, team/timeline, and deployment assumptions are unavailable. |
| **Total** | **46 / 100** | |

The score could move substantially after the security fixes, integration evidence, and requirements clarification. It should not be read as an evaluation of team capability or academic merit.

## 15. Final verdict

- **Suitable for a real-world software product today?** No. The identified object-level access gap, public coursework paths, token exposure, TLS defaults, and seeded administrator credentials are release blockers for real student information.
- **Appropriate for a university SE group project?** Yes, as a substantial prototype and architecture-learning project. It demonstrates practical layering, relational modelling, TypeScript contracts, role portals, and service-level rules. The security findings make a strong, bounded improvement objective for the group.
- **Must change before implementation continues?** The team can continue non-sensitive feature work, but before connecting shared or real records it must fix SEC-01 through SEC-06, validate data access by object, and adopt a real migration/bootstrap process.
- **Can be postponed?** Microservices, complex DI frameworks, distributed events, a generalized state machine, multi-region scale, and a cache cluster can wait until requirements and measurements justify them. Basic authorization, data minimization, safe migrations, test coverage, logging, and backup cannot.

### Research references

- [OWASP Top 10:2025](https://top10.owasp.org/) — current awareness taxonomy for application security risks.
- [OWASP Application Security Verification Standard 5.0.0](https://asvs.owasp.org/) — requirements framework for designing and testing application security controls.
- [OWASP API1:2023 Broken Object Level Authorization](https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/) — actor-to-object authorization guidance.
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) — password and session guidance.
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — CSRF and SameSite limitations.
- [Microsoft Azure Architecture Center: Architecture styles](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles) — architecture trade-offs and style selection.
- [Next.js Authentication Guide](https://nextjs.org/docs/app/guides/authentication) — authentication, session, and authorization guidance for the App Router.
- [Express production security best practices](https://expressjs.com/en/advanced/best-practice-security/) — TLS, cookies, brute-force defenses, and dependency security.
- [PostgreSQL constraints documentation](https://www.postgresql.org/docs/current/ddl-constraints.html) — database constraint behavior and limitations.
