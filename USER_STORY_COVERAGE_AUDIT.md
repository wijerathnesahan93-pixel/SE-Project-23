# LPF IntelliLearn — User Story Coverage Audit

**Audit date:** 9 December 2026  
**Source of truth:** `USER_STORIES.md` (US-001–US-099)  
**Scope:** Read-only source review plus safe local checks; no application source, schema, or data was changed by this audit.  
**Overall verdict:** The project has a substantial feature implementation, but the approved scope is not ready to be declared complete. Several access-control rules are not consistently enforced, official report data can be fabricated by fallback code, and multiple approved capabilities have no functioning API workflow.

## 1. Executive summary

The full approved list is present in `USER_STORIES.md`, so the audit covers all 99 sequential story IDs. The codebase has functional-looking portals and API modules for all four roles, academic structure, learning materials, assignments, marking, analytics, AI chat, and manual attendance. Important requirements are still represented by schemas, UI, fallbacks, or partial APIs without a complete workflow. A page, table, or route alone was not counted as proof.

### Coverage statistics

| Measurement | Result |
|---|---:|
| Total approved user stories | 99 |
| Fully implemented (evidence-backed) | 1 |
| Partially implemented | 8 |
| Not implemented | 8 |
| Implemented but broken | 21 |
| Duplicated stories | 0 |
| Unnecessary / out of scope stories | 0 |
| Needs improvement | 61 |
| Strict completion percentage | **1 / 99 = 1.01%** (1.0% rounded) |
| Complete UI → API → database end-to-end workflows run safely | **0 / 99** |

The strict completion figure is intentionally conservative. Only US-056 has a focused passing test for its acceptance rule. The complete UI/API/database journeys were not run because the available scratch integration scripts connect to whichever database is configured and contain record-creation/deletion steps. The workspace does not establish that database as disposable. The percentage is therefore an evidence threshold, not a claim that only one story has code. Source code for many additional stories exists, but the complete behavior has not been established.

### Safe checks performed

- `npm test`: **passed, 11/11 tests**. These are API service/helper tests using fakes; they do not connect to PostgreSQL or exercise browser pages.
- `npm run typecheck`: **passed** across workspaces.
- `npm run build:api`: **passed**.
- `npm run build:web`: **passed**; Next.js generated all 33 routes.
- `npm --workspace @lpf/shared run build`: **passed**.
- No live database, migration, scratch regression script, browser E2E, backup, or restore test was run.

The worktree already contained uncommitted application changes before this audit. Those changes were preserved. `USER_STORIES.md` and the earlier architecture review are untracked files in the current worktree; confirm both are included in the project deliverables if intended.

## 2. Status rules and limitations

Each story has exactly one status. “Needs improvement” includes code that is present but whose security, validation, completeness, or test evidence is inadequate. “Implemented but broken” is reserved for source-level contradictions or defects that directly violate the story. **No status implies that the workflow was runtime-tested unless a test result is stated.**

The one fully implemented story, US-056, is a focused calculation rule: the shared diagnostic function and its unit tests cover the Weak/Good/Very Good boundaries. It does not imply that every dashboard or report displaying the classification was end-to-end tested.

## 3. Story-by-story audit

Evidence paths below are relative to the repository root. Related stories use common files; each note identifies the relevant implementation or specific gap.

### Authentication and access control (US-001–US-007)

| ID | Status | Evidence / finding |
|---|---|---|
| US-001 | NEEDS IMPROVEMENT | Login exists in `apps/api/src/modules/auth/auth.routes.ts` and `auth.service.ts`; role portals exist. Token persistence in `apps/web/lib/auth.ts` and authorization/session cache limitations need remediation. No login E2E test. |
| US-002 | NEEDS IMPROVEMENT | Logout revokes the session in `auth.service.ts`, but browser storage/cookie cleanup and cross-process revocation are not demonstrated end-to-end. |
| US-003 | NOT IMPLEMENTED | `password_reset_tokens` exists in `apps/api/src/db/schema.sql`, but `auth.routes.ts` has no password recovery endpoint or recovery workflow. |
| US-004 | NEEDS IMPROVEMENT | Passwords use bcrypt in auth/user services, but tokens are also in localStorage and URL-token auth is accepted; revocation cache can be stale. |
| US-005 | IMPLEMENTED BUT BROKEN | Role middleware and parent/student checks exist. Teacher assignment read paths and student-to-assignment enrollment checks are missing in several ID-based operations. |
| US-006 | NEEDS IMPROVEMENT | Repositories commonly use parameterized SQL, but controllers pass untrusted `req.body` values and file metadata without consistent runtime schemas/semantic validation. |
| US-007 | NEEDS IMPROVEMENT | Central error handling exists in `apps/api/src/middleware/error.middleware.ts`, but `err.details` is returned in production and logs include request URLs. |

### User accounts and parent/student links (US-008–US-013)

| ID | Status | Evidence / finding |
|---|---|---|
| US-008 | NEEDS IMPROVEMENT | Admin account creation is implemented by `users.routes.ts`, `users.service.ts`, and `users.repository.ts`; no full create → persist → login workflow was run. |
| US-009 | NEEDS IMPROVEMENT | User listing/editing endpoints and the Admin Users page exist. Validation, transaction behavior, and post-edit session behavior need improvement and runtime verification. |
| US-010 | NEEDS IMPROVEMENT | Role selection and persistence exist; role changes do not appear to revoke existing JWT sessions promptly. |
| US-011 | NEEDS IMPROVEMENT | Activate/deactivate endpoint exists and revokes sessions in the database, but cache revocation is process-local and not tested across instances. |
| US-012 | NEEDS IMPROVEMENT | Parent link creation is present in the Admin UI/API and protected by database uniqueness. Full login-to-child workflow not run. |
| US-013 | NEEDS IMPROVEMENT | Link update/delete routes exist. Relationship changes and their audit trail are not covered by integration tests. |

### Academic structure and institute management (US-014–US-021)

| ID | Status | Evidence / finding |
|---|---|---|
| US-014 | NEEDS IMPROVEMENT | Category, level, and group CRUD exists in `academics` modules and Admin Classes UI; no end-to-end persistence check. |
| US-015 | NEEDS IMPROVEMENT | Student group assignment is represented by `student_group_assignments` and Admin Classes workflows. Constraints and historical reassignment behavior need validation. |
| US-016 | NEEDS IMPROVEMENT | Subject create/update endpoints and UI exist; no full CRUD workflow test. |
| US-017 | NEEDS IMPROVEMENT | Subject enrollment routes and `subject_enrollments` table exist. Student assignment visibility currently filters by group but not reliably by subject enrollment (see US-039). |
| US-018 | NEEDS IMPROVEMENT | Teacher/group/subject assignments exist, with suitability checks. Teacher access must still be enforced against each record and workflow. |
| US-019 | NEEDS IMPROVEMENT | Academic-year creation/activation is implemented; single-active-year and date-integrity behavior need database-backed checks. |
| US-020 | NEEDS IMPROVEMENT | Term CRUD exists. Start/end date ordering and changes affecting published marks/reports are not shown as protected invariants. |
| US-021 | NEEDS IMPROVEMENT | Institute profile/branding endpoints and UI exist. No generated-report integration test verifies that every approved branding field appears correctly. |

### Student dashboard and learning materials (US-022–US-026)

| ID | Status | Evidence / finding |
|---|---|---|
| US-022 | PARTIALLY IMPLEMENTED | Student dashboard and feature pages exist, but student notification delivery is absent and some dashboard/report paths use fallback/demo values. |
| US-023 | NEEDS IMPROVEMENT | Student profile/group data is returned by analytics/assignment APIs and displayed in the portal; no profile workflow test. |
| US-024 | IMPLEMENTED BUT BROKEN | `resolveTargetStudentId` protects student IDs, but assignment listing and attempt/submission APIs do not consistently enforce the student's subject/group enrollment. |
| US-025 | NEEDS IMPROVEMENT | Subject → Topic → Subtopic → Files model and student materials pages/API exist. Full authorized browsing workflow was not run. |
| US-026 | IMPLEMENTED BUT BROKEN | Enrollment is checked for the materials API, but `/uploads` is mounted as public static content in `apps/api/src/server.ts`; copied file URLs bypass that check. |

### Teacher portal and learning material management (US-027–US-033)

| ID | Status | Evidence / finding |
|---|---|---|
| US-027 | IMPLEMENTED BUT BROKEN | Teacher materials/marks query assigned subjects in places, but `teacherAssignments` has unscoped ID-based read operations, and assignment creation does not verify the teacher is assigned to the submitted group/subject. |
| US-028 | NEEDS IMPROVEMENT | Material upload, topic/subtopic creation, and file association exist in `teacherMaterials.service.ts`; required metadata and persistence were not E2E tested. |
| US-029 | NEEDS IMPROVEMENT | Service limits a batch to 20 files and clamps reported size to 50 MB. It does not prove decoded content size; base64 travels through a 50 MB JSON parser, so actual upload capacity can be lower than the stated limit. |
| US-030 | NEEDS IMPROVEMENT | Text topic/subtopic creation is implemented in the material service/repository. No integration test confirms IDs and relations are created correctly. |
| US-031 | NEEDS IMPROVEMENT | Material list/update/delete routes exist; record-level ownership and authorized file removal require broader review and tests. |
| US-032 | IMPLEMENTED BUT BROKEN | Filename sanitization exists, but actual MIME/file-signature allowlisting and secure download authorization are missing. User-supplied MIME is cleaned, not validated against an approved set. |
| US-033 | IMPLEMENTED BUT BROKEN | File metadata and local storage exist, but private files are served publicly and storage is not durable shared object storage for multi-instance deployment. |

### Assignment creation and publication (US-034–US-038)

| ID | Status | Evidence / finding |
|---|---|---|
| US-034 | NEEDS IMPROVEMENT | One assignment module supports MCQ and Essay. `createAssignment` defaults any non-MCQ type to Essay and does not verify the teacher is assigned to the target subject/group. |
| US-035 | NEEDS IMPROVEMENT | Title, instructions, deadline, and question-paper file fields are supported. Resource validation and deadline semantics need tests. |
| US-036 | IMPLEMENTED BUT BROKEN | Published assignments are filtered for student groups, but a teacher can submit arbitrary subject/group IDs to `createAssignment`; this can publish outside their assignment scope. |
| US-037 | NEEDS IMPROVEMENT | MCQ builder stores options, answer, topic, and marks; only the correct-option enum is constrained in SQL. Request-level option, topic-membership, and mark validation are incomplete. |
| US-038 | NEEDS IMPROVEMENT | Question replacement is blocked after submissions begin, but code does not clearly enforce the story's “before publishing” cutoff. |

### Student assignment submission and MCQ marking (US-039–US-044)

| ID | Status | Evidence / finding |
|---|---|---|
| US-039 | IMPLEMENTED BUT BROKEN | `listPublishedAssignments` filters by active group only, not enrolled subject. If no active group IDs exist, the group filter is omitted and all published assignments can be returned. |
| US-040 | IMPLEMENTED BUT BROKEN | MCQ submission checks publication, deadline, and prior attempt, but not whether the authenticated student belongs to the assignment's group/subject. |
| US-041 | NEEDS IMPROVEMENT | MCQ scoring logic is present and one unit test covers score/percentage/correct count. Topic-level persistence and actual PostgreSQL transaction/workflow were not run. |
| US-042 | NEEDS IMPROVEMENT | Result endpoint returns score/feedback/question breakdown. It has no API/database E2E test. |
| US-043 | IMPLEMENTED BUT BROKEN | Teacher submission/answer-key reads are routed to teachers, but the read service methods do not pass/check the authenticated teacher against the assignment. |
| US-044 | IMPLEMENTED BUT BROKEN | Analytics include student-level assignment results, but `getAnalytics` reads by assignment ID without teacher ownership/assignment authorization. |

### Essay/file submission and marking (US-045–US-052)

| ID | Status | Evidence / finding |
|---|---|---|
| US-045 | NEEDS IMPROVEMENT | Essay creation supports subject/group/topic/title/instructions/deadline/max mark. Teacher assignment authorization and numeric/date validation are incomplete. |
| US-046 | IMPLEMENTED BUT BROKEN | Submission checks that an assignment is published and before deadline, but does not verify the student is enrolled/assigned to its group and does not securely validate file content/size. |
| US-047 | IMPLEMENTED BUT BROKEN | Submission list exists, but teacher read path does not check assignment-level access. |
| US-048 | IMPLEMENTED BUT BROKEN | Teacher download checks that the submission belongs to the supplied assignment, but does not authorize that teacher for the assignment; the `/uploads` path is public. |
| US-049 | IMPLEMENTED BUT BROKEN | Teacher grading endpoint checks assignment access, but an awarded mark outside 0..maximum is not rejected; percentage is clamped while the raw mark may still be persisted. |
| US-050 | NEEDS IMPROVEMENT | Grade write/update path exists, but permitted correction rules, audit, and concurrency behavior need tests. |
| US-051 | IMPLEMENTED BUT BROKEN | Percentage formula is present, but bounds are not enforced before persistence and topic evidence has not been verified against database results. |
| US-052 | NEEDS IMPROVEMENT | Student result endpoint exposes awarded mark, percentage, and feedback for a matching submission; integration/privacy behavior is untested. |

### Topic-level analytics (US-053–US-059)

| ID | Status | Evidence / finding |
|---|---|---|
| US-053 | NEEDS IMPROVEMENT | Topic/question relationships and analytics queries exist. No representative-data test verifies the per-topic MCQ aggregation formula. |
| US-054 | NEEDS IMPROVEMENT | MCQ and essay scores are normalized in service/query paths, but no integration test checks both types together. |
| US-055 | NEEDS IMPROVEMENT | Student/teacher analytics aggregate topic evidence; all-time averaging semantics and duplicate/missing submission handling are not verified. |
| US-056 | FULLY IMPLEMENTED | `packages/shared/src/diagnostic.ts` implements the three thresholds and `diagnostic.test.ts` passes boundary tests (<50, 50–74.99, ≥75). This is unit-level evidence for the rule, not an E2E claim for every screen. |
| US-057 | NEEDS IMPROVEMENT | Student performance endpoints/pages exist; data scope and calculations need database-backed verification. |
| US-058 | NEEDS IMPROVEMENT | Teacher performance service filters assigned subjects/groups and renders student-level results; no cross-teacher isolation test. |
| US-059 | NEEDS IMPROVEMENT | Group-level topic summaries exist in teacher performance, but aggregation correctness and group authorization are unverified. |

### Physical examination marks (US-060–US-061)

| ID | Status | Evidence / finding |
|---|---|---|
| US-060 | NEEDS IMPROVEMENT | Teacher marks UI/API accept year, term, group, subject, and student marks. Relationship validation across all selected IDs and a save/read workflow were not tested. |
| US-061 | NEEDS IMPROVEMENT | Upsert path supports mark correction; it does not consistently reject values above a configured maximum and no audit/transaction E2E test was run. |

### Student AI Assistant (US-062–US-074)

| ID | Status | Evidence / finding |
|---|---|---|
| US-062 | NEEDS IMPROVEMENT | A single student AI route/page exists. Dashboard integration and enrolled-subject behavior need runtime verification. |
| US-063 | NEEDS IMPROVEMENT | Gemini prompt supports tutoring/explanations/practice in general; required task-specific behavior is not tested. |
| US-064 | NEEDS IMPROVEMENT | Backend builds student profile/weak-topic context, but response accuracy and scope are unverified. |
| US-065 | NEEDS IMPROVEMENT | Chat history and academic context are supplied; retrieval of the student's exact post-assessment mistakes is not established. |
| US-066 | NEEDS IMPROVEMENT | No explicit Sinhala-English shorthand/spelling acceptance tests or prompt guidance were found. Provider capability alone is not evidence of this story. |
| US-067 | PARTIALLY IMPLEMENTED | Socratic tutoring instruction exists, but explicit clarification behavior for genuinely ambiguous prompts is not specified or tested. |
| US-068 | NEEDS IMPROVEMENT | Conversation/message tables and persistence/recent history queries exist. Cross-session history workflow and retention limits are untested. |
| US-069 | NEEDS IMPROVEMENT | AI endpoints write chat messages, not assignment records. A regression test proving practice has no official grading/analytics side effects is absent. |
| US-070 | PARTIALLY IMPLEMENTED | Backend blocks AI during active MCQ attempts and corresponding service tests pass; the UI “hidden” behavior and all AI endpoints were not E2E verified. |
| US-071 | NEEDS IMPROVEMENT | Controller resolves the student from the authenticated principal and repository provides student context; no request-level security test proves no cross-student context leakage. |
| US-072 | NOT IMPLEMENTED | `AiRepository` has no learning-material/topic/subtopic retrieval query. |
| US-073 | PARTIALLY IMPLEMENTED | General tutor prompt exists, but no resource lookup/fallback branch exists because US-072 material retrieval is absent. |
| US-074 | NEEDS IMPROVEMENT | API key/model are backend environment settings and a general IP limiter exists. Per-user AI quotas, abuse controls, and prompt-injection defenses are not implemented/evidenced. |

### Attendance and RFID (US-075–US-078)

| ID | Status | Evidence / finding |
|---|---|---|
| US-075 | NOT IMPLEMENTED | RFID mappings, external event ID, and integration-log tables exist, but there is no API/webhook route or ingestion service that receives external provider events. Manual/QR/simulated attendance is not this integration. |
| US-076 | NEEDS IMPROVEMENT | Student attendance endpoint/page exists; term calculations and actual RFID-synced data were not tested. |
| US-077 | PARTIALLY IMPLEMENTED | Teacher marks/performance code can expose group attendance percentages, but there is no clearly dedicated teacher attendance workflow/term summary. |
| US-078 | NEEDS IMPROVEMENT | Admin attendance UI and API cover reports/manual/QR simulation; source provider integration is missing and no end-to-end data verification was run. |

### Parent portal (US-079–US-085)

| ID | Status | Evidence / finding |
|---|---|---|
| US-079 | NEEDS IMPROVEMENT | Parent pages and child dashboard endpoints exist; no complete login-to-dashboard E2E run. |
| US-080 | NEEDS IMPROVEMENT | Linked-child subjects endpoint and page exist; authorization/data response not integration-tested. |
| US-081 | NEEDS IMPROVEMENT | Parent progress endpoint aggregates assignment/grade/feedback data, but no end-to-end correctness test. |
| US-082 | PARTIALLY IMPLEMENTED | Parent progress includes academic mark information, but release policy and exact physical-term mark behavior are not fully evidenced. |
| US-083 | NEEDS IMPROVEMENT | Parent attendance endpoint checks linkage and calculates summaries; one service test covers the 80% threshold, not the full workflow. |
| US-084 | IMPLEMENTED BUT BROKEN | Parent reports page has preview/print controls, not an authorized official PDF download. `ParentService` supplies hard-coded fallback grades/attendance and can append a fabricated report row. |
| US-085 | NEEDS IMPROVEMENT | Parent-child checks are applied across child service operations; one unlinked-parent denial test passes. Route+database E2E coverage is absent. |

### Term Academic Reports (US-086–US-090)

| ID | Status | Evidence / finding |
|---|---|---|
| US-086 | IMPLEMENTED BUT BROKEN | Student selects a term, but Download calls `window.print()`; there is no protected PDF generation/download API. Fallback report values can be synthetic. |
| US-087 | IMPLEMENTED BUT BROKEN | `studentAnalyticsService.getReports` constructs fallback coursework/exam marks, rank, remarks, and issue date when no saved report exists. No application code inserts/releases a generated official report or creates its PDF. |
| US-088 | NEEDS IMPROVEMENT | Current report response does not include AI chat or detailed topic analytics, but there is no validated official report artifact to verify. |
| US-089 | IMPLEMENTED BUT BROKEN | Parent can query report rows with relationship checks, but download is a preview/print action and fabricated fallback report entries/data are possible. |
| US-090 | NEEDS IMPROVEMENT | Student and parent JSON paths have identity/link checks. Protected PDF/file access cannot be verified because the official PDF flow is absent and static uploads are public. |

### Notifications (US-091–US-094)

| ID | Status | Evidence / finding |
|---|---|---|
| US-091 | NOT IMPLEMENTED | Student header shows a notification control, but there is no student notification API or notification creation pipeline. |
| US-092 | NOT IMPLEMENTED | Teacher UI shows a notification control, but no teacher notification API or event delivery pipeline exists. |
| US-093 | PARTIALLY IMPLEMENTED | Parent can read/mark notification rows, but application code has no notification writer/event producer; only pre-existing rows would be visible. |
| US-094 | NOT IMPLEMENTED | No admin notification management/creation routes or UI workflow exists. |

### Security, audit, backup, and secrets (US-095–US-099)

| ID | Status | Evidence / finding |
|---|---|---|
| US-095 | PARTIALLY IMPLEMENTED | Audit-log table and some user/attendance writes exist. Coverage is not system-wide and related writes are not always transactional. |
| US-096 | NOT IMPLEMENTED | No backup scheduler, backup storage/configuration, or verified backup job is present. `db:fresh` is a reset tool, not a backup. |
| US-097 | NOT IMPLEMENTED | No restore procedure/command or restore test is present. |
| US-098 | IMPLEMENTED BUT BROKEN | Uploads are publicly served; actual file-type verification and malware scanning were not found. Filename sanitization alone does not meet this story. |
| US-099 | NEEDS IMPROVEMENT | Gemini key is read from backend environment and not referenced by frontend code. Production secret-manager integration is absent; migration code also contains fixed demo credentials. |

## 4. Highest-priority findings

| Priority | Finding | Affected stories | Consequence and next action |
|---|---|---|---|
| **Critical** | Assignment authorization is missing on teacher reads, teacher assignment creation, and student assignment access/submission. | US-005, 024, 027, 034, 036, 039–040, 043–048 | Students can query/submit to published assignments outside their class; teachers can read answer keys, submissions, files, or analytics by ID without assignment-level checks. Scope every service/repository operation by authenticated actor, assignment, enrolled subject/group, and role. Add negative tests for each endpoint. |
| **Critical** | “Official” reports can show fabricated academic data. | US-084, 086–090 | Student report code uses fallback marks/grades/rank/remarks and `window.print()` as download; parent code has hard-coded report fallbacks and can append a fake report row. Replace demo fallback with explicit “not released” state; implement a persisted report generation/release workflow and a protected PDF endpoint before calling reports official. |
| **Critical** | Private files are reachable through public static `/uploads`. | US-026, 032–033, 046–048, 084, 090, 098 | A URL can bypass app-level enrollment/parent/teacher checks. Put private files outside the public root and require authorized downloads or short-lived signed access. Validate actual MIME/signature and size; malware scanning remains missing. |
| **High** | RFID provider integration is represented by schema comments/tables only. | US-075–078 | No API/webhook ingestion, signature/authentication, provider mapping, idempotency processing, or integration failure handling exists. Implement against the approved vendor contract; manual/QR simulation must remain a separate workflow. |
| **High** | Notifications are read-only for parents; there is no event creation/recipient pipeline. | US-091–094 | Student/teacher controls are largely visual and parent rows are not produced by app workflows. Define events/recipients and implement authorized APIs before presenting delivery as functional. |
| **High** | No official report PDF generator, report release pipeline, or term report writer exists. | US-086–090 | `term_reports` is read in repository code but no application insert/update path was found. UI print is not a generated official downloadable artifact. |
| **High** | Backup and restore are absent. | US-096–097 | No production recovery capability or restore evidence. Define RPO/RTO, automated encrypted backup, retention, and scheduled restore drills. |
| **High** | Essay grading accepts a raw awarded mark outside its maximum. | US-049–051, 061 | Percentage may be clamped while the raw score persists above max. Reject negative/out-of-range scores at the service and database boundary; record an audit event and test correction rules. |
| **High** | File upload metadata is not reliable validation. | US-029, 032–033, 046, 098 | Size is clamped as metadata, content is base64 JSON, MIME is not truly allowlisted, and no scan is present. Use streaming/quota limits, verify bytes and type, generate storage keys, and separate private/public buckets. |
| **Medium** | Audit logging, error details, and session invalidation have gaps. | US-002, 004, 007, 010–011, 095 | Security actions may not be recorded atomically; role changes can leave stale sessions; production error details may disclose internals. Make writes transactional, revoke on role/security change, sanitize error/log fields. |

These findings align with the core record-level and authorization risks in [OWASP API1:2023](https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/). This is a source audit, not a penetration test or compliance certification.

## 5. Missing and broken end-to-end workflows

| Workflow | Source trace | Runtime result |
|---|---|---|
| Admin creates account → account persists → user logs in | Admin user routes/service/repository and auth login are present. | Not run; no isolated disposable database/browser environment established. |
| Admin assigns teacher → teacher sees only assigned classes/students | Academic assignment and teacher list queries are present. Some teacher paths are scoped; assignment create/read paths are not consistently scoped. | Not run; source-level authorization gaps found. |
| Student enrolment → relevant assignments/dashboard | Enrollment schema and group query exist; assignment list filters group only and omits filter when no group exists. | Not run; source-level scope defect found. |
| Teacher uploads material → authorized student opens file | Upload and enrollment-checked material APIs exist; files are also served directly via public static path. | Not run; public file bypass found. |
| Teacher creates MCQ → student submits → teacher reviews results | Service code and one mocked MCQ unit test exist. Student enrollment and teacher object-level checks are absent on relevant paths. | Not run against PostgreSQL or browser. |
| Essay submission → teacher grade → student sees result | Services and DB transaction helpers exist; file and mark validation/access gaps remain. | Not run against PostgreSQL or browser. |
| Teacher enters physical marks → official term report | Physical mark APIs exist; report read code uses fallbacks and no report generation/release writer was found. | Not run; report workflow incomplete in source. |
| Commercial RFID event → attendance record | Mapping/log schema exists; no ingestion API/webhook found. | Not run; source workflow absent. |
| Parent login → linked children only → released report | Parent-child access is explicitly checked and a service denial test passes. Report data/PDF behavior contains fabricated fallback data. | Not run end-to-end. |
| AI uses authorized student data and materials | Student context and chat history are queried by student ID; AI repository has no learning-material retrieval. | Service tests pass for active-MCQ guard; provider/database workflow not run. |

The provided `scratch` scripts were inspected but not executed: they use the configured database and contain writes/cleanup. Running them could alter existing data. E2E verification should be done only against a named disposable test database with seeded test accounts and a cleanup plan.

## 6. Duplicate, unnecessary, and removal candidates

No approved user story is identified as out of scope, and no complete user-story capability is confirmed as needlessly duplicated. **Nothing was removed.** Keep the requested features and improve their implementation.

| Candidate | Location | Recommendation | Safety / dependency notes |
|---|---|---|---|
| Admin attendance simulation/batch simulation | `apps/api/src/modules/attendance/attendance.routes.ts`, Admin Attendance page | **IMPROVE** — label as demo-only and disable or permission-gate it in production. | Could create false official records; inspect whether the presentation/demo requires it before removal. |
| Student/parent report fallback values and generated placeholder report rows | `studentAnalytics.service.ts`, `parent.service.ts` | **IMPROVE** — remove fabricated values from production response; show an explicit empty/pending state. | This is not removal of the Reports feature; required reports need real source data and a real release/PDF workflow. |
| Fallback coursework PDF when a submission file is missing | `StorageService.generateCourseworkFallbackPdf`, student/teacher assignment services | **IMPROVE** — return a clear missing-file error; never present a generated placeholder as the learner’s submitted work. | Keep PDF utility only if another real requirement uses it; currently it can misrepresent missing evidence. |
| Route aliases for the same operation (e.g. dashboard stats/overview, subjects/learning-materials) | `*.routes.ts` modules | **MERGE** after checking all frontend callers and external consumers. | Do not remove aliases until consumers are inventoried and API compatibility is considered. |
| Index DDL declared in both `schema.sql` and `db/indexes.ts`; candidate overlapping indexes | Schema and index bootstrap | **MERGE/IMPROVE** — make migrations the single source and inspect actual index usage before dropping anything. | `IF NOT EXISTS` generally prevents duplicate creation under the same name; verify actual database definitions and query plans first. |
| Dev reset/seed scripts | `apps/api/src/db/reset_fresh_system.ts`, seed scripts | **KEEP** for isolated local/dev use, but guard from production. | Reset scripts are destructive by design; do not run against a production/shared database. |

## 7. Architecture and database assessment

- The current Next.js + Express + PostgreSQL modular monolith remains a reasonable project architecture. No user story requires microservices.
- The schema has relational tables and useful foreign keys, unique constraints, role/status checks, and many indexes. This provides a good data-model foundation, but it is not sufficient evidence of runtime integrity.
- Several user-owned/academic records cascade on user deletion. Confirm retention rules; student marks, attendance, submissions, and audit history should not disappear unexpectedly.
- Schema bootstrap uses `CREATE TABLE IF NOT EXISTS` and is not a versioned migration history. Migration code also seeds fixed demo accounts; separate bootstrap/demo seed from production migrations.
- `enable_rls.ts` enables RLS but does not define policies. Do not run this as a blanket production fix; policies and runtime DB privileges must be designed and tested together.
- Index definitions are repeated across schema/startup code; several may overlap. No `EXPLAIN ANALYZE`, production workload test, or PostgreSQL performance measurement was run. Avoid claiming the schema is “optimized” until query plans and expected traffic are known.
- There is no application backup/restore process. `db:fresh` is a destructive reset, not recovery.
- Production readiness is also limited by the security issues in [ARCHITECTURE_REVIEW.md](ARCHITECTURE_REVIEW.md), especially session token storage, DB TLS verification, public uploads, and incomplete object-level authorization.

## 8. Security, performance, and UX issues

### Security and permissions

1. Fix teacher assignment-level access for create, read, answer-key, submission, download, grade, and analytics operations.
2. Enforce student group/subject enrollment on assignment listing, attempt retrieval, MCQ submission, and essay submission.
3. Make private coursework/material downloads authorization-checked; remove `?token=` and localStorage tokens; implement appropriate CSRF/origin defenses for cookie sessions.
4. Reject out-of-range marks; validate request schemas, assignment types, question structure, file type/size and cross-record relationships.
5. Require database TLS verification. Remove hard-coded demo credentials from production migration paths.
6. Add shared/durable audit logs and revoke sessions on role/password/security events.

### Performance and user experience

- The Next build and typecheck pass, but there is no load test or database plan evidence. Index presence alone is not proof of optimization.
- 50 MB JSON limits are global and base64 uploads add encoding overhead. Use streamed file uploads and per-file/user limits.
- In-memory API caches and rate-limit maps are process-local; they do not coordinate across replicas.
- Report and notification controls can look complete while their backend workflow is absent. Use accurate empty/pending states instead of fabricated content.
- The student assignment list must not return all published assignments when a student has no active groups.

## 9. Prioritized development plan

### Phase 1 — Critical bugs and data integrity

1. **P0:** Fix teacher assignment create/read scope and student enrollment scope. Modules: teacher/student assignments, contexts, repositories.
2. **P0:** Stop serving private uploads publicly; add authorized download and real upload validation. Modules: server, storage, teacher materials, student submissions.
3. **P0:** Remove fabricated academic data and implement safe pending/empty report state. Ensure a report cannot be labeled official before actual release.
4. **P0:** Enforce valid marks and cross-record IDs; make grade/audit writes atomic.
5. **P0:** Remove production-capable fixed demo credentials; require verified DB TLS.

### Phase 2 — Missing user stories

1. **High:** Password recovery (US-003).
2. **High:** Approved RFID provider API/webhook ingestion (US-075), with authentication, idempotency, and failure logs.
3. **High:** Term report generation, persistence, release, and protected PDF download (US-086–090).
4. **High:** Notification event/recipient creation and student/teacher/admin APIs (US-091–094).
5. **High:** Backup, retention, restore runbook, and tested restore (US-096–097).
6. **Medium:** AI learning-material retrieval, clarification/mixed-language acceptance tests, per-user quotas, and prompt-injection defenses (US-066–074).

### Phase 3 — Existing functionality improvements

1. Runtime schema validation and bounds for all create/update/upload/grade operations.
2. Transactional parent link, user/session/audit, material, marks, and notification updates.
3. Remove mock values and fake timestamps from attendance/report/analytics responses.
4. Verify group and subject-level data filters for all teacher/student/parent operations.

### Phase 4 — Duplicate and unnecessary feature cleanup

1. Inventory route aliases and frontend callers; merge only after compatibility review.
2. Consolidate schema/index definitions into versioned migrations and remove only index duplicates confirmed by DB inspection.
3. Keep demo simulation/reset tools out of production builds/roles; remove only if no assessed workflow depends on them.

### Phase 5 — Performance, security, and UX

1. Measure hot queries with representative data and `EXPLAIN (ANALYZE, BUFFERS)`; tune indexes from query evidence.
2. Add page-size limits, streaming uploads, shared rate limits, structured logs, request IDs, readiness, and graceful shutdown.
3. Add secure session, CSRF, dependency, and upload scanning policies for the deployment target.
4. Agree on data retention and privacy handling for student/minor records and AI-provider prompts.

### Phase 6 — Regression and release readiness

1. Set up a disposable PostgreSQL test database; never reuse `.env` production/shared connection for tests.
2. Add database integration and HTTP role/object-authorization tests; add one E2E path for each portal.
3. Verify migrations from an empty database and from the current schema; test rollback and backup restore.
4. Build both apps, run tests, complete security review, stage with realistic data, then pilot with rollback and support plans.

## 10. Final readiness assessment

**System readiness: Not ready to declare complete or to use with real academic records.** The application structure and many workflows are in place, and automated checks/builds pass. However, source-level authorization defects, publicly accessible files, synthetic official report data, absent approved RFID/notification/backup/report workflows, and missing full-stack tests remain release blockers.

The next gate should be a read-only requirements-to-code review already grounded in `USER_STORIES.md`, followed by fixes to Phase 1. Before calling any story fully implemented, run that story's acceptance path in an isolated environment and retain the test evidence. No feature/table/file should be removed until its dependencies and user-story mapping are reviewed.
