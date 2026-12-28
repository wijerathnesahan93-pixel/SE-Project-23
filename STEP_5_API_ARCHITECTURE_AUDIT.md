# STEP 5 – INDUSTRY-STANDARD API ARCHITECTURE AUDIT
## LPF IntelliLearn

> **Audit Mode:** Strict Read-Only Code & Architecture Inspection (no source code, database schema, migration, dependency, or configuration file was modified).
> **Repository Root:** `d:\LMS-SE PROJECT`
> **Stack Inspected:** Express.js `^4.21.2` + TypeScript (`apps/api`), PostgreSQL (`pg`), Redis/ioredis (optional distributed cache & rate-limit backend), Zod `^4.6.7`, `@node-rs/argon2`, `@node-rs/bcrypt`, Next.js 15 / React 19 frontend (`apps/web`), Shared package (`@lpf/shared`).
> **Roles Covered:** `STUDENT`, `TEACHER`, `PARENT`, `ADMIN`

---

## 1. Executive Summary

LPF IntelliLearn implements a **well-structured Modular Monolith** with strict module isolation (`Controller → Service → Repository` plus a centralized composition root in `apps/api/src/core/composition.ts`), parameterized SQL queries across every module inspected (zero SQL injection found), Argon2id password hashing on native worker threads, HS256 JWT verification backed by a PostgreSQL `user_sessions` table, strict Zod body validation on all mutating routes (without `.passthrough()`), magic-byte upload inspection, and object-level database authorization guards on `/uploads/materials/*` and `/uploads/coursework/*`.

However, the API **does not yet fully meet enterprise production readiness** without addressing specific high- and medium-severity security, validation, resilience, and consistency gaps uncovered directly in code:

| Dimension | Rating | Summary Assessment |
| :--- | :---: | :--- |
| **Modular Architecture & Layering** | **Strong (82 / 100)** | Zero cross-module direct imports (enforced by automated test), clean composition root, `withTransaction()` enforced across repositories. Minor duplication and unwired exports remain. |
| **Authentication & Authorization** | **Moderate-Strong (70 / 100)** | Fail-closed session validation, RBAC middleware, and strong Parent/Student ABAC checks. Weakened by 2 confirmed authorization bugs (`API-H01`, `API-H02`), authz-ordering oracles (`API-M01`), no refresh tokens (`API-M03`), and cross-replica cache revocation gaps (`API-M02`). |
| **Input Validation & Data Protection** | **Moderate (64 / 100)** | Strong body validation coverage with Zod; **zero** query-parameter Zod validation, incomplete path-parameter validation, missing length/array bounds (`API-M06`, `API-M08`), and URL/file-upload validation inconsistencies (`API-H04`). |
| **REST Design & API Consistency** | **Fair (58 / 100)** | Clear `/api/v1` prefix and resource grouping, but 7 duplicated route aliases, mixed response envelopes, `POST` used for updates/reads, non-idempotent toggle, cross-role route mounting, missing JSON 404 handler, and no OpenAPI spec (`API-L01`, `API-I01`). |
| **Rate Limiting, Uploads & Resilience** | **Moderate (62 / 100)** | Thoughtful Campus-NAT-safe rate limiting with Redis TCP/REST adapters, but non-atomic Redis TTL initialization (`API-M05`), shared auth limiter across login/OTP flows (`API-M04`), and RAM-heavy 55 MB buffered multipart uploads + 50 MB JSON limits (`API-H03`). |
| **Error Handling & Observability** | **Moderate (68 / 100)** | Centralized `errorHandler` maps PostgreSQL codes cleanly and hides 500 messages outside development, but CORS blocks return 500 (`API-L03`), `/health` reports 200 when DB is down (`API-L02`), and `audit_logs` omits key security events (`API-M07`). |
| **API Testing Maturity** | **Moderate (65 / 100)** | 77 API test definitions (76 passed, 0 failed, 1 live-Postgres integration test skipped because `TEST_DATABASE_URL` is unset). Strong unit/service tests, weak HTTP-level cross-role/negative coverage across all 160 route registrations. |

**Findings Breakdown:** **0 Critical** | **4 High** | **10 Medium** | **8 Low** | **4 Informational**

**Overall Verdict:** **Conditional Pass — Targeted Hardening Required Before Enterprise Production.**
Do **not** rewrite or decompose into microservices. The Modular Monolith is structurally sound for a four-role school LMS; the prioritized remediation roadmap below closes every confirmed gap incrementally within the existing architecture.

---

## 2. API Architecture Overview

### 2.1 Runtime Pipeline (`apps/api/src/server.ts`)
Requests traverse the Express middleware stack in the following order:

1. **Baseline Security Headers & Correlation ID** (`server.ts:53-80`): Sets `X-Request-Id`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`. Logs finished requests with status `>= 400` outside `NODE_ENV=test`.
2. **CORS** (`server.ts:83-104`): Allowlists `http://localhost:3000`, `http://127.0.0.1:3000`, and `CORS_ORIGIN` outside production; `CORS_ORIGIN` only in production; `credentials: true`; `maxAge: 86400`.
3. **Global Rate Limiter** (`server.ts:106`): `generalApiRateLimiter` (runs *before* body parsing and route authentication; verifies JWT via `resolveAuthenticatedRateLimitUserId` for per-user Campus-NAT scoping).
4. **CSRF Origin / Fetch-Metadata Guard** (`server.ts:109-134`): Blocks non-GET/HEAD/OPTIONS cookie-authenticated requests with cross-site `Sec-Fetch-Site` or untrusted `Origin` (bypassed when `NODE_ENV === 'test'` or `Authorization: Bearer ` is present).
5. **Body Parsers** (`server.ts:136-142`): `express.json({ limit: '50mb' })` mounted on 4 route prefixes (`/teacher/materials`, `/teacher/subjects`, `/teacher/assignments`, `/student/assignments`); `1mb` JSON and URL-encoded limits elsewhere.
6. **Protected File Serving** (`server.ts:145-167`): `uploadsAuthGuard` → `uploadsRouter.get('/:bucket/:fileName', ...)`, serving `subjects` inline and `materials`/`coursework` as attachments with `Content-Security-Policy: default-src 'none'; sandbox`.
7. **API Routers** (`server.ts:170-184`): Mounted under `API_PREFIX` (default `/api/v1`) across 14 domain modules plus `healthRouter`.
8. **Centralized Error Handler** (`server.ts:187`): `errorHandler` maps `AppError` subclasses and PostgreSQL constraint codes (`23505`, `23503`, `23514`, `22P02`, `22007`, `22008`). *(No JSON 404 catch-all handler precedes it.)*

### 2.2 Modular Monolith Structure & Composition Root
- **14 Domain Modules (`apps/api/src/modules/`):** `academics`, `ai`, `attendance`, `auth`, `dashboard`, `institute`, `notifications`, `parent`, `student-analytics`, `student-assignments`, `teacher-assignments`, `teacher-marks`, `teacher-materials`, `users`.
- **Cross-Module Decoupling:** Enforced via `apps/api/src/__tests__/architecture-boundaries.test.ts` (zero direct cross-module imports) and port interfaces in `apps/api/src/core/ports.ts` (`DomainNotificationPort`, `StudentReportGeneratorPort`, `ObjectStorageAdapter`, `CacheStorePort`, `RateLimitStorePort`).
- **Composition Root:** `apps/api/src/core/composition.ts` wires concrete services together (e.g., `notificationsService` → `attendanceService`, `teacherMarksService`, `teacherAssignmentsService`, `studentAssignmentsService`, `studentAnalyticsService`; `studentAnalyticsService` → `parentService`).
- **Database Access Layer:** `apps/api/src/db/index.ts` manages a single `pg.Pool` with cloud SSL configuration, `statement_timeout` (default 15s), `query_timeout` (default 20s), transient retry on read queries, and `withTransaction()`. `apps/api/src/db/enable_rls.ts` enables PostgreSQL Row Level Security without permissive policies to block Supabase PostgREST `anon`/`authenticated` exposure.
- **API Versioning Strategy:** URI path prefix versioning via `API_PREFIX = process.env.API_PREFIX || '/api/v1'` (`server.ts:50`). Only `v1` exists; no deprecation headers or version negotiation policy are defined.

---

## 3. Complete API Endpoint Inventory

Total discovered across all routers: **160 route registrations** (**167 unique `METHOD + path` combinations** due to 7 array-aliased routes).

**Legend:** `Auth` = `requireAuth` | `Roles` = `requireRole([...])` | `BodyZ` = `validateRequest(schema)` | `ParamsZ` = `validateRequest(schema, 'params')` | `QueryZ` = `validateRequest(schema, 'query')` (currently **0** across the entire API).

### 3.1 System & Uploads (`health.route.ts`, `server.ts`)
| Method | Full Path | Auth / Role | Validation | Handler |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/v1/` | Public | None | `healthRouter` |
| GET | `/api/v1/health` | Public | None | `healthRouter` |
| GET | `/uploads/:bucket/:fileName` | Public for `subjects/*`; Auth + DB ABAC for `materials/*` & `coursework/*` | Manual path decode & `sanitizeFileName` | `uploadsAuthGuard` → `uploadsRouter` |

### 3.2 Authentication (`auth.routes.ts` — mounted at `/api/v1/auth`)
| Method | Full Path | Auth / Role | Rate Limit | Validation | Handler |
| :--- | :--- | :--- | :--- | :--- | :--- |
| POST | `/api/v1/auth/login` | Public | `loginRateLimiter` | BodyZ (`loginBodySchema`) | `authController.login` |
| POST | `/api/v1/auth/forgot-password` | Public | `loginRateLimiter` | BodyZ (`forgotPasswordBodySchema`) | `authController.forgotPassword` |
| POST | `/api/v1/auth/reset-password` | Public | `loginRateLimiter` | BodyZ (`resetPasswordBodySchema`) | `authController.resetPassword` |
| POST | `/api/v1/auth/logout` | Auth (any role) | Global | BodyZ (`optionalEmptyBodySchema`) | `authController.logout` |
| GET | `/api/v1/auth/me` | Auth (any role) | Global | None | `authController.me` |
| GET | `/api/v1/auth/current-term` | Auth (any role) | Global | None | `authController.getCurrentTerm` |
| GET | `/api/v1/auth/institute` | Public | Global | None | `authController.getInstitute` |

### 3.3 Admin Dashboard (`dashboard.routes.ts` — mounted at `/api/v1/admin`, `ADMIN` only)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/admin/dashboard-overview` *(alias: `/dashboard-stats`)* | None | `dashboardController.getOverview` |

### 3.4 Admin Attendance (`attendance.routes.ts` — mounted at `/api/v1/admin`, `ADMIN` only)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/admin/attendance/summary` *(alias: `/attendance/stats`)* | None | `attendanceController.getSummary` |
| GET | `/api/v1/admin/attendance/daily-logs` | None | `attendanceController.getDailyLogs` |
| GET | `/api/v1/admin/attendance/classes` | None | `attendanceController.getClasses` |
| GET | `/api/v1/admin/attendance/class/:classId` | None (ParamsZ missing) | `attendanceController.getClassRoster` |
| GET | `/api/v1/admin/attendance/student/:studentId/history` | None (ParamsZ missing) | `attendanceController.getStudentHistory` |
| POST | `/api/v1/admin/attendance/mark` | BodyZ (`markAttendanceBodySchema`) | `attendanceController.markAttendance` |
| POST | `/api/v1/admin/attendance/simulate-batch` | BodyZ (`simulateBatchBodySchema`) | `attendanceController.simulateBatch` |
| GET | `/api/v1/admin/attendance/export/:classId` | None (ParamsZ missing) | `attendanceController.exportClassCsv` |

### 3.5 Admin Institute Profile (`institute.routes.ts` — mounted at `/api/v1/admin`, `ADMIN` only)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/admin/institute-profile` | None | `instituteController.getProfile` |
| PUT | `/api/v1/admin/institute-profile` | BodyZ (`updateInstituteProfileBodySchema`) | `instituteController.updateProfile` |

### 3.6 Admin Users & Parent-Student Links (`users.routes.ts` — mounted at `/api/v1/admin`, `ADMIN` only)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/admin/users-init-data` | None | `usersController.getUsersInitData` |
| GET | `/api/v1/admin/users` | None (QueryZ missing) | `usersController.listUsers` |
| POST | `/api/v1/admin/users` | BodyZ (`createUserBodySchema`) | `usersController.createUser` |
| PUT | `/api/v1/admin/users/:id` | ParamsZ + BodyZ | `usersController.updateUser` |
| PATCH | `/api/v1/admin/users/:id/status` | ParamsZ + BodyZ (`optionalEmptyBodySchema`) | `usersController.toggleUserStatus` |
| DELETE | `/api/v1/admin/users/:id` | ParamsZ | `usersController.deleteUser` |
| GET | `/api/v1/admin/parent-student-links` *(alias: `/parent-student`)* | None | `usersController.getParentStudentLinks` |
| POST | `/api/v1/admin/parent-student-links` | BodyZ | `usersController.createParentStudentLink` |
| PUT | `/api/v1/admin/parent-student-links/:parentId` | ParamsZ + BodyZ | `usersController.updateParentStudentLink` |
| DELETE | `/api/v1/admin/parent-student-links/:parentId` | ParamsZ | `usersController.deleteParentStudentLink` |

### 3.7 Admin Academics, Classes, Subjects, Cambridge & Promotions (`academics.routes.ts` — mounted at `/api/v1/admin`, `ADMIN` only)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/admin/academic-categories` | None | `listCategories` |
| POST | `/api/v1/admin/academic-categories` | BodyZ | `createCategory` |
| PUT | `/api/v1/admin/academic-categories/:id` | ParamsZ + BodyZ | `updateCategory` |
| PATCH | `/api/v1/admin/academic-categories/:id/status` | ParamsZ + BodyZ | `setCategoryStatus` |
| GET | `/api/v1/admin/academic-levels` | None | `listLevels` |
| POST | `/api/v1/admin/academic-levels` | BodyZ | `createLevel` |
| PUT | `/api/v1/admin/academic-levels/:id` | ParamsZ + BodyZ | `updateLevel` |
| PATCH | `/api/v1/admin/academic-levels/:id/status` | ParamsZ + BodyZ | `setLevelStatus` |
| GET | `/api/v1/admin/enrollments` | None (QueryZ missing) | `listEnrollments` |
| POST | `/api/v1/admin/enrollments/enrol` | BodyZ | `enrolStudent` |
| POST | `/api/v1/admin/enrollments/withdraw` | BodyZ | `withdrawStudent` |
| GET | `/api/v1/admin/academic-calendar` | None | `getCalendar` |
| POST | `/api/v1/admin/academic-years` | BodyZ | `createAcademicYear` |
| PATCH | `/api/v1/admin/academic-years/:id/active` | ParamsZ + BodyZ (`optionalEmptyBodySchema`) | `activateAcademicYear` |
| DELETE | `/api/v1/admin/academic-years/:id` | ParamsZ | `deleteAcademicYear` |
| POST | `/api/v1/admin/academic-years/:id/terms` | ParamsZ + BodyZ | `createTermForYear` |
| PATCH | `/api/v1/admin/academic-terms/:id/active` | ParamsZ + BodyZ (`optionalEmptyBodySchema`) | `activateAcademicTerm` |
| DELETE | `/api/v1/admin/academic-terms/:id` | ParamsZ | `deleteAcademicTerm` |
| GET | `/api/v1/admin/classes` | None | `listClasses` |
| POST | `/api/v1/admin/classes` | BodyZ | `createClass` |
| PUT | `/api/v1/admin/classes/:id` | ParamsZ + BodyZ | `updateClass` |
| DELETE | `/api/v1/admin/classes/:id` | ParamsZ | `deleteClass` |
| POST | `/api/v1/admin/classes/:id/terms` | ParamsZ + BodyZ | `createClassTerm` |
| PATCH | `/api/v1/admin/classes/:id/terms/:termId` | ParamsZ + BodyZ | `updateClassTerm` |
| POST | `/api/v1/admin/classes/:id/enrol` | ParamsZ + BodyZ | `enrolStudentInClass` |
| DELETE | `/api/v1/admin/classes/:id/unmap/:studentId` *(alias: `/classes/:id/enrol/:studentId`)* | ParamsZ | `unmapStudentFromClass` |
| GET | `/api/v1/admin/subjects` | None (QueryZ missing) | `listSubjects` |
| POST | `/api/v1/admin/subjects` | BodyZ | `createSubject` |
| PATCH | `/api/v1/admin/subjects/:id` | ParamsZ + BodyZ | `updateSubject` |
| PATCH | `/api/v1/admin/subjects/:id/status` | ParamsZ + BodyZ | `setSubjectStatus` |
| GET | `/api/v1/admin/subjects/:id/enrollments` | None (ParamsZ missing) | `getSubjectEnrollments` |
| POST | `/api/v1/admin/subjects/:id/assign-teacher` | ParamsZ + BodyZ | `assignTeacherToSubject` |
| POST | `/api/v1/admin/classes/:id/subjects` | ParamsZ + BodyZ | `addSubjectToClass` |
| PUT | `/api/v1/admin/classes/:id/subjects/:subjectId/teacher` | ParamsZ + BodyZ | `updateClassSubjectTeacher` |
| PATCH | `/api/v1/admin/classes/:id/subjects/:subjectId/weights` | ParamsZ + BodyZ | `updateClassSubjectWeights` |
| PUT | `/api/v1/admin/classes/:id/subjects/:subjectId/students` | ParamsZ + BodyZ | `updateClassSubjectStudents` |
| PUT | `/api/v1/admin/classes/:id/students/subjects` | ParamsZ + BodyZ | `updateClassStudentsSubjects` |
| DELETE | `/api/v1/admin/classes/:id/subjects/:subjectId` | ParamsZ | `removeSubjectFromClass` |
| GET | `/api/v1/admin/cambridge/grading-schemes` | None | `listGradingSchemes` |
| PUT | `/api/v1/admin/cambridge/grading-schemes/:id/boundaries` | ParamsZ + BodyZ | `updateGradingSchemeBoundaries` |
| GET | `/api/v1/admin/cambridge/syllabus-options` | None (QueryZ missing) | `listSyllabusOptions` |
| POST | `/api/v1/admin/cambridge/syllabus-options` | BodyZ | `createSyllabusOption` |
| POST | `/api/v1/admin/cambridge/syllabus-options/:id/components` | ParamsZ + BodyZ | `addSyllabusComponent` |
| GET | `/api/v1/admin/cambridge/series` | None | `listExaminationSeries` |
| POST | `/api/v1/admin/cambridge/series` | BodyZ | `createExaminationSeries` |
| GET | `/api/v1/admin/cambridge/thresholds` | None (QueryZ missing) | `getGradeThresholds` |
| PUT | `/api/v1/admin/cambridge/thresholds` | BodyZ | `saveGradeThresholds` |
| GET | `/api/v1/admin/cambridge/entries` | None (QueryZ missing) | `listExamEntries` |
| POST | `/api/v1/admin/cambridge/entries` | BodyZ | `createOrUpdateExamEntry` |
| POST | `/api/v1/admin/cambridge/results/release` | BodyZ | `releaseCambridgeResults` |
| GET | `/api/v1/admin/promotions` | None (QueryZ missing) | `listPromotions` |
| POST | `/api/v1/admin/promotions` | BodyZ | `promoteStudents` |

### 3.8 Notifications (`notifications.routes.ts` — mounted at `/api/v1/notifications`)
| Method | Full Path | Auth / Role | Validation | Handler |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/v1/notifications/` | Auth (any role) | None | `getMyNotifications` |
| POST | `/api/v1/notifications/read` | Auth (any role) | BodyZ | `markRead` |
| GET | `/api/v1/notifications/broadcasts` | Auth + `ADMIN` | None | `listBroadcasts` |
| POST | `/api/v1/notifications/broadcast` | Auth + `ADMIN` | BodyZ | `broadcast` |

### 3.9 Teacher Marks & Diagnostics (`teacherMarks.routes.ts` — mounted at `/api/v1/teacher`, `TEACHER` / `ADMIN`)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/teacher/performance` | None (QueryZ missing) | `getPerformance` |
| POST | `/api/v1/teacher/performance/assign` | BodyZ | `assignRemedialPractice` |
| GET | `/api/v1/teacher/performance/export-pdf` | None (QueryZ missing) | `exportDiagnosticPdf` |
| GET | `/api/v1/teacher/marks/meta` | None | `getMarksMeta` |
| GET | `/api/v1/teacher/marks/physical` | None (QueryZ missing) | `getPhysicalMarks` |
| GET | `/api/v1/teacher/examinations` | None (QueryZ missing) | `listExaminations` **(BOLA — see `API-H01`)** |
| POST | `/api/v1/teacher/examinations` | BodyZ | `createExamination` |
| POST | `/api/v1/teacher/marks/physical` | BodyZ | `savePhysicalMarks` |
| GET | `/api/v1/teacher/marks/cambridge/meta` | None | `getCambridgeMeta` |
| GET | `/api/v1/teacher/marks/cambridge` | None (QueryZ missing) | `getCambridgeMarksRoster` |
| POST | `/api/v1/teacher/marks/cambridge` | BodyZ | `saveCambridgeComponentMarks` **(CF check gap — see `API-H02`)** |
| GET | `/api/v1/teacher/attendance` | None (QueryZ missing) | `getAttendance` |

### 3.10 Teacher Assignments (`teacherAssignments.routes.ts` — mounted at `/api/v1/teacher`, `TEACHER` / `ADMIN`)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/teacher/assignments` | None (QueryZ missing) | `listAssignments` |
| POST | `/api/v1/teacher/assignments` | BodyZ | `createAssignment` |
| GET | `/api/v1/teacher/assignments/meta` | None | `getMeta` |
| GET | `/api/v1/teacher/assignments/:id` | None (ParamsZ missing) | `getAssignment` |
| PUT | `/api/v1/teacher/assignments/:id` | ParamsZ + BodyZ | `updateAssignment` |
| DELETE | `/api/v1/teacher/assignments/:id` | ParamsZ | `deleteAssignment` |
| GET | `/api/v1/teacher/assignments/:id/questions` | None (ParamsZ missing) | `getQuestions` |
| POST | `/api/v1/teacher/assignments/:id/questions` | BodyZ (ParamsZ missing) | `saveQuestions` |
| GET | `/api/v1/teacher/assignments/:id/submissions` | None (ParamsZ/QueryZ missing) | `getSubmissions` |
| GET | `/api/v1/teacher/assignments/:id/submissions/:subId/download` | None (ParamsZ missing) | `downloadSubmission` |
| POST | `/api/v1/teacher/assignments/:id/grade` | BodyZ (ParamsZ missing) | `gradeSubmission` |
| GET | `/api/v1/teacher/assignments/:id/analytics` | None (ParamsZ missing) | `getAnalytics` |

### 3.11 Teacher Materials & Curriculum (`teacherMaterials.routes.ts` — mounted at `/api/v1/teacher`, `TEACHER` / `ADMIN`)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/teacher/dashboard` | None (QueryZ missing) | `getDashboard` |
| GET | `/api/v1/teacher/classes` *(alias: `/cohorts`)* | None | `getClasses` |
| GET | `/api/v1/teacher/subjects` | None (QueryZ missing) | `getSubjects` |
| POST | `/api/v1/teacher/subjects/:id/cover` | ParamsZ + BodyZ | `uploadSubjectCover` |
| PATCH | `/api/v1/teacher/subjects/:id/cover` | ParamsZ + BodyZ | `uploadSubjectCover` *(duplicate verb)* |
| GET | `/api/v1/teacher/materials` | None (QueryZ missing) | `listMaterials` |
| GET | `/api/v1/teacher/materials/meta` | None | `getMaterialsMeta` |
| POST | `/api/v1/teacher/materials` | Multipart + BodyZ | `createMaterial` |
| PUT | `/api/v1/teacher/materials/:id` | ParamsZ + BodyZ | `updateMaterial` |
| DELETE | `/api/v1/teacher/materials/:id` | ParamsZ | `deleteMaterial` |
| DELETE | `/api/v1/teacher/materials/files/:fileId` | ParamsZ | `deleteMaterialFile` |
| POST | `/api/v1/teacher/topics` | BodyZ | `createTopic` |
| PUT | `/api/v1/teacher/topics/:id` | ParamsZ + BodyZ | `updateTopic` |
| PUT | `/api/v1/teacher/topics/:id/week` | ParamsZ + BodyZ | `assignTopicWeek` |
| DELETE | `/api/v1/teacher/topics/:id` | ParamsZ | `deleteTopic` |
| POST | `/api/v1/teacher/subtopics` | BodyZ | `createSubtopic` |
| PUT | `/api/v1/teacher/subtopics/:id` | ParamsZ + BodyZ | `updateSubtopic` |
| DELETE | `/api/v1/teacher/subtopics/:id` | ParamsZ | `deleteSubtopic` |

### 3.12 Student Analytics & Reports (`studentAnalytics.routes.ts` — mounted at `/api/v1/student`, `STUDENT` / `ADMIN`)
| Method | Full Path | Auth / Role | Validation | Handler |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/v1/student/dashboard-overview` | `STUDENT` / `ADMIN` | None (QueryZ missing) | `getDashboardOverview` |
| GET | `/api/v1/student/subjects` *(alias: `/learning-materials`)* | `STUDENT` / `ADMIN` | None (QueryZ missing) | `getSubjects` |
| GET | `/api/v1/student/attendance` | `STUDENT` / `ADMIN` | None (QueryZ missing) | `getAttendance` |
| GET | `/api/v1/student/reports` | `STUDENT` / `ADMIN` | None (QueryZ missing) | `getReports` |
| GET | `/api/v1/student/reports/annual` | `STUDENT` / `ADMIN` | None (QueryZ missing) | `getAnnualReport` |
| GET | `/api/v1/student/reports/pdf` | `STUDENT` / `ADMIN` | None (QueryZ missing) | `downloadReportPdf` |
| POST | `/api/v1/student/reports/release` | **`ADMIN` only** | BodyZ | `releaseTermReports` *(misplaced mount)* |
| GET | `/api/v1/student/performance` *(alias: `/results`)* | `STUDENT` / `ADMIN` | None (QueryZ missing) | `getPerformance` |

### 3.13 Student Assignments & Materials (`studentAssignments.routes.ts` — mounted at `/api/v1/student`, `STUDENT` / `ADMIN`)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/student/assignments` | None (QueryZ missing) | `listAssignments` |
| GET | `/api/v1/student/assignments/:id/mcq` | None (ParamsZ missing) | `getMcqAttempt` |
| POST | `/api/v1/student/assignments/:id/mcq-submit` | ParamsZ + BodyZ | `submitMcq` |
| POST | `/api/v1/student/assignments/:id/essay-submit` | Multipart + ParamsZ + BodyZ | `submitEssay` |
| GET | `/api/v1/student/assignments/:id/download` | None (ParamsZ missing) | `downloadCoursework` |
| GET | `/api/v1/student/assignments/:id/result` | None (ParamsZ missing) | `getAssignmentResult` |
| GET | `/api/v1/student/subjects/:id/weeks` | None (ParamsZ missing) | `getSubjectWeeks` |
| GET | `/api/v1/student/subjects/:id/materials` | None (ParamsZ/QueryZ missing) | `getSubjectMaterials` |

### 3.14 Student AI Assistant (`ai.routes.ts` — mounted at `/api/v1/student/ai`, `STUDENT` / `ADMIN`)
| Method | Full Path | Rate Limit | Validation | Handler |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/v1/student/ai/conversations` | Global | None | `listConversations` |
| POST | `/api/v1/student/ai/conversations` | Global | BodyZ | `createConversation` |
| GET | `/api/v1/student/ai/conversations/:id` | Global | None (ParamsZ missing) | `getConversation` |
| POST | `/api/v1/student/ai/conversations/:id/messages` | `aiRateLimiter` | BodyZ (ParamsZ missing) | `sendMessage` |
| DELETE | `/api/v1/student/ai/conversations/:id` | Global | ParamsZ | `deleteConversation` |
| GET | `/api/v1/student/ai/suggested-prompts` | Global | None | `getSuggestedPrompts` |

### 3.15 Parent Portal (`parent.routes.ts` — mounted at `/api/v1/parent`, `PARENT` only)
| Method | Full Path | Validation | Handler |
| :--- | :--- | :--- | :--- |
| GET | `/api/v1/parent/children` | None | `getChildren` |
| GET | `/api/v1/parent/children/:studentId/dashboard` | None (ParamsZ missing) | `getChildDashboard` |
| GET | `/api/v1/parent/children/:studentId/subjects` | None (ParamsZ missing) | `getChildSubjects` |
| GET | `/api/v1/parent/children/:studentId/progress` | None (ParamsZ/QueryZ missing) | `getChildProgress` |
| GET | `/api/v1/parent/children/:studentId/attendance` | None (ParamsZ missing) | `getChildAttendance` |
| GET | `/api/v1/parent/children/:studentId/reports` | None (ParamsZ missing) | `getChildReports` |
| GET | `/api/v1/parent/children/:studentId/reports/:reportId/pdf` | None (ParamsZ missing) | `downloadChildReportPdf` |
| GET | `/api/v1/parent/notifications` | None | `getNotifications` |
| POST | `/api/v1/parent/notifications/read` | BodyZ | `markNotificationsRead` |

---

## 4. REST Design Assessment

| Criterion | Status | Observed Evidence |
| :--- | :---: | :--- |
| **API Versioning** | **Pass** | Consistent `/api/v1` mount prefix in `server.ts:50,170-184`. No deprecation/sunset header policy exists yet. |
| **HTTP Methods & Semantics** | **Partial** | RPC-style paths (`POST /enrollments/enrol`, `POST /enrollments/withdraw`, `POST /subjects/:id/assign-teacher`), state updates via `POST` (`POST /notifications/read`, `POST /parent/notifications/read`, `POST /marks/physical`, `POST /marks/cambridge`, `POST /assignments/:id/questions` which replaces all questions), and `POST` + `PATCH` mapped to the same cover-upload handler (`teacherMaterials.routes.ts:30-41`). |
| **HTTP Status Codes** | **Partial** | `createConversation` (`ai.controller.ts:41`), `createTopic` (`teacherMaterials.controller.ts:92`), `createSubtopic` (`teacherMaterials.controller.ts:97`), and `submitMcq`/`submitEssay` (`studentAssignments.controller.ts:28,35`) return `200 OK` instead of `201 Created`. `parent.service.ts:659` returns `404` when a service dependency is missing. CORS rejection returns `500` (`server.ts:99`). |
| **Resource Naming & Role Scoping** | **Partial** | `POST /api/v1/student/reports/release` is an `ADMIN`-only endpoint mounted under `/api/v1/student` (`studentAnalytics.routes.ts:27-32`). `GET /student/learning-materials` is an alias for `getSubjects` (does not return materials). |
| **Response Envelope Consistency** | **Fail** | `BaseController.ok()` returns `{ success: true, data }`, while `academics.controller.ts`, `users.controller.ts`, `institute.controller.ts`, and `attendance.controller.ts` frequently return non-standard shapes (`{ success: true, message }`, `{ success: true, message, data }`, `{ success: true, alreadyMarked, message, data }`) or double-nested `{ success: true, data: { message, data } }` (`academics.controller.ts:299,304,316,340`). |
| **Idempotency** | **Partial** | `PUT /marks/...` semantics are safe via upsert, but `PATCH /users/:id/status` (`users.routes.ts:28-33`, `users.service.ts:422`) toggles status with an empty body—repeating the request flips state back, unlike `academics.routes.ts:56,72,163` which accept `{ isActive: boolean }`. No `Idempotency-Key` header support exists for non-idempotent POST flows. |
| **Pagination, Filtering & Sorting** | **Fail** | Only `GET /admin/users` accepts `limit`/`page`, and its `total` field reports the **page slice length** (`users.service.ts:241`) rather than total matching rows. `ai`, `notifications`, `parent-student-links`, `assignments`, `materials`, and `academics` list endpoints lack pagination (`PaginatedListMeta` in `packages/shared/src/contracts.ts:93-97` is unused in controllers). |
| **Duplicate / Aliased Endpoints** | **Partial** | 7 routes register dual aliases (`dashboard-overview`/`dashboard-stats`, `attendance/summary`/`stats`, `parent-student-links`/`parent-student`, `classes/:id/unmap/:studentId`/`enrol/:studentId`, `student/subjects`/`learning-materials`, `student/performance`/`results`, `teacher/classes`/`cohorts`), plus duplicated `POST /parent/notifications/read` vs `POST /notifications/read`. |
| **404 JSON Contract** | **Fail** | No catch-all 404 middleware precedes `errorHandler` in `server.ts:187`, so unmatched API paths return Express's default HTML `Cannot GET ...` response. |

---

## 5. Authentication & Authorization Assessment

### 5.1 Confirmed Strengths
- **Password Hashing:** `apps/api/src/lib/passwordHash.ts` uses `@node-rs/argon2` (`Argon2id`, `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`) asynchronously on worker threads, with seamless legacy bcrypt verification and background rehashing (`auth.service.ts:88-92`).
- **Timing-Equalized Login:** `auth.service.ts:78-86` runs `verifyPassword()` against a dummy Argon2id hash when a user does not exist, returning uniform `401 INVALID_CREDENTIALS`.
- **Fail-Closed Session Verification:** `auth.middleware.ts:102-254` pins `algorithms: ['HS256']`, requires `JWT_SECRET`, verifies session existence and revocation status in PostgreSQL `user_sessions`, checks `users.is_active`, and resolves the authoritative `role` from PostgreSQL (preventing stale-claim role elevation after demotion).
- **CSRF Defense-in-Depth:** `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies (`auth.controller.ts:25-31`) paired with `Sec-Fetch-Site` and `Origin` checks for cookie-authenticated mutations (`server.ts:109-134`).
- **Strong Parent & Student ABAC:** Every child-scoped method in `parent.service.ts` calls `assertParentChildAccess(parentId, studentId)` (`parent.service.ts:178-183`), and `parent.repository.ts:374,394` enforces `status = 'RELEASED'`. Student endpoints resolve `req.user.id` via `resolveTargetStudentId` (`core/studentContext.ts:7-15`), preventing IDOR via `?studentId=` tampering.
- **Exam-Lock Guardrail:** `AiService.assertNoActiveMcqAttempt` (`ai.service.ts:18-29`) blocks students from calling Gemini during active `IN_PROGRESS` MCQ attempts.
- **File Access Authorization:** `uploadsAuth.middleware.ts` + `fileAccess.repository.ts` enforce DB-backed RBAC/ABAC for `materials/*` and `coursework/*` (admin, assigned teacher, enrolled student, linked parent).

### 5.2 Confirmed Weaknesses & Authorization Bugs
1. **Cross-Cohort BOLA (`API-H01`):** `GET /api/v1/teacher/examinations` (`teacherMarks.controller.ts:135-148`, `teacherMarks.service.ts:438-445`, `teacherMarks.repository.ts:366-399`) omits `teacherId` and role filtering entirely, returning examinations for any `academicGroupId` in the institution.
2. **Cambridge Carry-Forward Ownership Gap (`API-H02`):** `POST /api/v1/teacher/marks/cambridge` (`teacherMarks.service.ts:740-754`) validates the 13-month carry-forward window via `findCarryForwardDateQuery`, which returns `see.student_id`, yet never verifies `cf.student_id === entry.studentId` or matching subject (unlike `academics.cambridge.service.ts:227-229`).
3. **Authz Ordering Oracles (`API-M01`):** `teacherAssignments.service.ts:493-511` (`saveQuestions`) and `686-704` (`gradeSubmission`) query submission counts / assignment-submission matches *before* invoking `assertTeacherAuthorizedForAssignment`, returning `400`/`404` instead of `403` to unauthorized teachers.
4. **Cross-Replica Session Cache Staleness (`API-M02`):** `userSessionHashes` (`auth.middleware.ts:39,73-83`) is process-local RAM only; invalidating a deactivated/demoted user on Instance A does not evict their session hash from Redis L2 cached by Instance B. `ScopedTtlCache.getAsync` (`cache.ts:216`) resets L1 TTL to a fresh 60s upon L2 hit (doubling max staleness to ~120s). `users.service.ts:380-382,423-425,461-462` also invalidates cache *before* the DB transaction commits.
5. **Single Long-Lived JWT & No Refresh Token Lifecycle (`API-M03`):** Login returns the raw JWT in both an `HttpOnly` cookie and the JSON response body (`auth.controller.ts:25-33`), has no refresh token rotation, and hardcodes cookie `maxAge` and DB `expires_at` to 7 days even if `JWT_EXPIRES_IN` differs (`auth.service.ts:102,110`). `jwt.sign` (`auth.service.ts:103`) does not explicitly pass `algorithm: 'HS256'`.
6. **OTP Hashing & Auth Enumeration (`API-M04`):** `auth.service.ts:48-50` hashes 6-digit OTPs with unkeyed SHA-256 (`${userId}:${otpCode}`), making an offline database leak trivially reversible ($10^6$ space). `forgotPassword` returns immediately for unknown accounts vs waiting on SMTP for real ones (timing oracle), and `resetPassword` emits distinct error codes (`RESET_CODE_LOCKED` vs `INVALID_RESET_CODE`).
7. **Admin Self-Demotion & Hardcoded Protected ID (`API-M09`):** `users.service.ts:346-407` lacks checks preventing an admin from demoting themselves or removing the last active admin, while `toggleUserStatus`/`deleteUser` rely on hardcoded `'usr_admin_01'` and admin emails (`users.service.ts:410,442,454`).
8. **Teacher With Zero Assignments Bypasses `403` (`API-L07`):** `teacherMarks.service.ts:82,92` checks `subjectList.length > 0` / `groupList.length > 0`, so newly created teachers with 0 assignments get `200 OK` empty state instead of `403 Forbidden` when probing arbitrary `subjectId`/`academicGroupId`. *(No data is leaked.)*
9. **Logout Error Suppression (`auth.controller.ts:50-52`):** Database failures during session revocation return `200 Logged out successfully` silently without logging, leaving the session active in PostgreSQL until expiry.

---

## 6. Input Validation Assessment

### 6.1 Coverage Summary
- **Request Body (`req.body`):** All mutating routes across all 14 modules attach `validateRequest(schema)` (verified by `validation-and-id.test.ts:177`). Default Zod object parsing strips unrecognized fields (blocking mass assignment in `req.body`), though only `optionalEmptyBodySchema` uses `.strict()` (`core/validationSchemas.ts:13`).
- **URL Path Parameters (`req.params`):** Partially covered (44 route registrations validate `params`). Missing on `attendance.routes.ts:15,16,19`, `ai.routes.ts:17,18`, `parent.routes.ts:14-22`, `studentAssignments.routes.ts:19,36,40,44,48`, `teacherAssignments.routes.ts:24,37,41,46,50,54,59`, and `academics.routes.ts:168`.
- **Query Parameters (`req.query`):** **0%** validated with Zod (`validateRequest(..., 'query')` does not appear anywhere in `apps/api/src/modules/`). Pagination (`page`, `limit`), filters (`role`, `status`, `diagnosticStatus`), IDs (`teacherId`, `studentId`, `seriesId`, `optionId`), and date parts (`year`, `month`) are cast ad hoc inside controllers.

### 6.2 Key Validation Gaps
- **Missing Upper Length / Array Bounds:** No `.max()` on passwords (`auth.schema.ts:29-31`, `users.schema.ts:21`) prior to Argon2id hashing; no `.max()` on `questions` array (`teacherAssignments.schema.ts:51`), `boundaries`/`thresholds`/`decisions` arrays (`academics.schema.ts:162,224,266`), `noteText`/`base64Data` (`studentAssignments.schema.ts:13-14`), `optionA..D`/`solutionRationale`/`explanation` (`teacherAssignments.schema.ts:15-23`), `message` (`notifications.schema.ts:10`), or user name/allocation fields (`users.schema.ts:17-27`).
- **Missing Format Constraints:** Unvalidated URL strings in `questionPaperFileSchema.fileUrl`, `mcqQuestionInputSchema.imageUrl`, `materialFileInputSchema.fileUrl`, `uploadSubjectCoverBodySchema.coverImageUrl`, `institute.schema.ts:6,12`, `notifications.schema.ts:14`, `academics.schema.ts:58,64`; unvalidated ISO date strings in `academics.schema.ts:77-78,83-84,111-112,213`; unvalidated hex color in `institute.schema.ts:7`; union allowing arbitrary non-numeric strings for `mark` in `teacherMarks.schema.ts:6`.
- **Schema/Service Drift:** `notifications.schema.ts:14` accepts `linkUrl` (dropped in service), `teacherMaterials.schema.ts:64` accepts `base64Data` (ignored in `uploadSubjectCover`), `teacherAssignments.service.ts:288` reads `academicTermId` (stripped by schema), and `institute.schema.ts:4` unnecessarily accepts `id` in `updateInstituteProfileBodySchema`.
- **No Shared Validation Package:** `packages/shared/src/contracts.ts` contains TypeScript interfaces only—no Zod schemas are shared between `apps/web` and `apps/api`. `markNotificationsReadBodySchema` is duplicated verbatim in `notifications.schema.ts:3-6` and `parent.schema.ts:3-6`.
- **SQL Injection & Deserialization:** **Pass.** All inspected queries use `$1..$N` placeholders; the two dynamic SQL builders (`academics.classes.subjects.repo.ts:80-100` and `teacherMaterials.repository.ts:166`) interpolate only hardcoded static SQL column/clause literals. No `eval`, `Function`, `vm`, or unsafe deserializers are used.

---

## 7. Error Handling Assessment

- **Centralized Error Middleware (`apps/api/src/middleware/error.middleware.ts`):** Uses `AppError` hierarchy (`BadRequestError` 400, `UnauthorizedError` 401, `ForbiddenError` 403, `NotFoundError` 404, `ConflictError` 409) and `BaseController.handle()` async wrapper so rejected promises always route to Express error handling.
- **PostgreSQL Error Mapping (`error.middleware.ts:37-55`):** Translates `23505` → `409 CONFLICT`, `23503` → `400 INVALID_REFERENCE`, `23514` → `400 CONSTRAINT_VIOLATION`, and `22P02`/`22007`/`22008` → `400 INVALID_FORMAT` without leaking table/column internals.
- **Stack Trace Protection:** `stack` is logged server-side only when `NODE_ENV === 'development'`, and `500` client messages are redacted outside `development` (`error.middleware.ts:26,31-34`).
- **Identified Gaps:**
  1. `server.ts:99` passes a plain `Error` (no `statusCode`) on blocked CORS origin → returns **500** instead of **403**.
  2. `server.ts:187` has no JSON **404** fallback route before `errorHandler`.
  3. `uploadsAuth.middleware.ts:133-138` swallows database authorization errors in an empty `catch {}` without logging.
  4. `auth.controller.ts:50-52` swallows logout revocation errors and returns `200`.
  5. `gemini.service.ts:253` includes raw upstream `lastError` in the thrown error message; `storage.service.ts:170` includes upstream status/path in thrown `Error` (mitigated in prod by 500 redaction, still logged verbatim).
  6. `server.ts:54` accepts arbitrary client-supplied `x-request-id` without length/charset sanitization (risk of log injection in structured JSON logs).
  7. Logging relies on `console.log`/`console.warn`/`console.error` instead of a structured logger with automatic PII/token redaction and log levels.

---

## 8. OWASP API Security Assessment (Top 10 — 2023)

| Risk ID | Category | Status | Evidence & Summary |
| :--- | :--- | :---: | :--- |
| **API1:2023** | Broken Object Level Authorization (BOLA) | **Fail (High)** | Strong on Parent/Student/FileAccess paths, **failed** on `GET /api/v1/teacher/examinations` (`API-H01`), Cambridge `carriedForwardEntryId` ownership (`API-H02`), and assignment authz-ordering oracles (`API-M01`). Also `assignRemedialPractice` omits cohort validation for `studentIds` (`API-L04`). |
| **API2:2023** | Broken Authentication | **Partial (Medium)** | Argon2id + timing-equalized login + DB-backed session revocation are strong. Gaps: unkeyed SHA-256 OTP hashing, timing/code enumeration on reset flows (`API-M04`), dual cookie + JSON JWT return, no refresh tokens, 7d hardcoded cookie/DB expiry (`API-M03`), cross-replica cache revocation gap (`API-M02`), unpinned `jwt.verify` in rate limiter (`API-M05`). |
| **API3:2023** | Broken Object Property Level Authorization | **Partial (Low–Med)** | Default Zod stripping blocks mass assignment on bodies, and `requireAuth` overrides role from DB. Gaps: `updateUser` echoes unpersisted `allocationPrimary`/`allocationSecondary` (`API-M09`), `institute.schema.ts:4` accepts `id`, `parent.service.ts:306,332` exposes `rfidCardUid`, `attendance.service.ts:352` exports raw `qr_token` in CSV, and `users.service.ts:485` returns fake `parentPhone`. |
| **API4:2023** | Unrestricted Resource Consumption | **Fail (High)** | 55 MB full-RAM multipart buffering + 50 MB JSON parser on 4 prefixes + double base64 decode (`API-H03`), missing `.max()` on passwords/arrays/strings, unbounded list endpoints (`API-M08`), non-atomic Redis rate-limit TTL (`API-M05`), and no `fetch` timeout in `HttpObjectStorageAdapter` (`API-L06`). |
| **API5:2023** | Broken Function Level Authorization (BFLA) | **Pass (with minor note)** | All module routers apply `requireAuth` + `requireRole(...)` at router level; `POST /student/reports/release` enforces `ADMIN` (`studentAnalytics.routes.ts:29`); `notifications` broadcast endpoints enforce `ADMIN` (`notifications.routes.ts:19,24`). Mounting an Admin route under `/student` is a design smell (`API-L01`), not a bypass. |
| **API6:2023** | Unrestricted Access to Sensitive Business Flows | **Partial (Medium)** | Exam-integrity guardrail blocks AI during active MCQ attempts (`ai.service.ts:18-29`), released term/Cambridge reports lock immutably. Gaps: `/forgot-password` allows up to 40 emails / 15m globally per email across IPs (`API-M04` — SMTP bombing/abuse); `/admin/attendance/simulate-batch` stays enabled when `NODE_ENV` is unset/`staging` (`API-L08`); `assignRemedialPractice` silently publishes targeted tasks to the entire cohort (`API-L04`). |
| **API7:2023** | Server-Side Request Forgery (SSRF) | **Pass (with unverified config note)** | No user-supplied URL is fetched server-side. Outbound calls target only `generativelanguage.googleapis.com` (`gemini.service.ts:104`), operator-configured SMTP (`mail.service.ts:35`), operator-configured Redis, and operator-configured `STORAGE_ENDPOINT` (`storage.service.ts:219`). Client-supplied `fileUrl`/`coverImageUrl` are stored only (though unvalidated external URLs remain an issue under `API-H04`). |
| **API8:2023** | Security Misconfiguration | **Partial (Low–Med)** | Strong baseline headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`). Gaps: CORS errors return 500, no CSP header on JSON API responses, HSTS sent unconditionally even on local HTTP, `trust proxy: 1` hardcoded without verifying reverse-proxy hops (`API-I04`), `/health` returns 200 on DB failure & exposes `localhost:3000` (`API-L02`), default DB credentials fallback (`db/index.ts:89-92`). |
| **API9:2023** | Improper Inventory Management | **Partial (Low)** | Clean `/api/v1` structure, but 7 duplicated route aliases, duplicate notification-read route, undocumented endpoints (no OpenAPI/Swagger spec), and simulation endpoint mounted directly in the production router (`API-L01`, `API-L08`, `API-I01`). |
| **API10:2023** | Unsafe Consumption of APIs | **Partial (Medium)** | Gemini client uses `x-goog-api-key` header, 8s per-model timeout, 22s total budget, 2 MB response size cap, and cooldown failover (`gemini.service.ts:54-126`). Gaps: untrusted DB strings interpolated directly into `systemInstruction` (`API-M10` — indirect prompt injection), `HttpObjectStorageAdapter` `fetch` lacks timeout/size cap (`API-L06`), and Redis REST `fetch` (`cache.ts:127`, `rateLimit.middleware.ts:186`) lacks request timeout (`AbortSignal.timeout`). |

---

## 9. Rate Limiting & Abuse Protection

- **Architecture (`apps/api/src/middleware/rateLimit.middleware.ts`):** Implements `RateLimitStorePort` with three backends: `InMemoryRateLimitStore`, `RedisTcpRateLimitStore` (`ioredis`), and `RedisRestRateLimitStore` (Upstash/Webdis-style HTTP pipeline).
- **Configured Limits:**
  - `generalApiRateLimiter`: `300 req/min` per authenticated `userId` (`API_RATE_LIMIT_USER_MAX`), or `1,500 req/min` per IP for unauthenticated calls (`API_RATE_LIMIT_ANON_IP_MAX`). Runs globally at `server.ts:106` (including `OPTIONS` preflights and `/health`).
  - `loginRateLimiter`: `15 attempts / 15m` per `(email + IP)`, `40 / 15m` globally per `email`, and `2,500 / 15m` per Campus NAT IP. Applied to `/login`, `/forgot-password`, and `/reset-password`.
  - `aiRateLimiter`: `20 req/min` per authenticated `userId` (`AI_RATE_LIMIT_USER_MAX`). Applied to `POST /api/v1/student/ai/conversations/:id/messages`.
- **Multi-Instance Readiness:** Works across multiple backend replicas **only** when `CACHE_PROVIDER=redis` (`REDIS_URL`) or `CACHE_PROVIDER=redis-rest` (`REDIS_REST_URL` + `REDIS_REST_TOKEN`) is configured. Default is `memory` (per-process only). During transient Redis outages, both Redis stores silently fall back to per-instance `InMemoryRateLimitStore` (fail-open for availability, weakening strict cluster-wide limits).
- **Confirmed Gaps:**
  1. **Non-Atomic TTL (`API-M05`):** Both `RedisTcpRateLimitStore` (`lines 132-147`) and `RedisRestRateLimitStore` (`lines 206-219`) run `INCR` + `PTTL` and then a *separate* `PEXPIRE`. A failure between calls leaves a key with no expiration (permanent lockout until manual cleanup). Use a Lua script or atomic `SET ... NX PX` + `INCR`.
  2. **Missing Limiter Separation (`API-M04`):** `/forgot-password` needs a dedicated, strict cooldown (e.g., 1 request / 60s, max 3–5 / hour per email) to prevent SMTP quota exhaustion and email bombing. `/reset-password` should not share its counter with `/login`. `resetLoginAttempts()` resets `rl:login:acct:${email}:${ip}` but never clears `rl:login:acct_global:${email}`.
  3. **Unverified JWT Algorithm (`API-M05`):** `resolveAuthenticatedRateLimitUserId` (`line 275`) omits `{ algorithms: ['HS256'] }`.
  4. **Missing Upload-Specific Limiter:** File upload endpoints (`essay-submit`, `materials`, `subjects/:id/cover`) and PDF exports (`reports/pdf`, `performance/export-pdf`) rely only on the 300 req/min general limiter.
  5. **Global Rate Limit Runs Before `OPTIONS` & `/health`:** Load-balancer health probes or CORS preflights share the anonymous IP bucket.

---

## 10. File Upload API Assessment

### 10.1 Endpoints Discovered
- `POST /api/v1/student/assignments/:id/essay-submit` (`studentAssignments.routes.ts:28-34`) — Multipart or JSON/base64, bucket `coursework`
- `POST /api/v1/teacher/materials` (`teacherMaterials.routes.ts:45-50`) — Multipart or JSON/base64 (up to 20 files), bucket `materials`
- `POST` / `PATCH /api/v1/teacher/subjects/:id/cover` (`teacherMaterials.routes.ts:30-41`) — JSON/base64 or URL, bucket `subjects`
- `POST /api/v1/teacher/assignments` (`teacherAssignments.routes.ts:22`) — Metadata/base64 `questionPaperFile` object (no multipart middleware)
- `GET /uploads/:bucket/:fileName` (`server.ts:145-167`) — Protected download/serving endpoint
- `GET /api/v1/student/assignments/:id/download` & `GET /api/v1/teacher/assignments/:id/submissions/:subId/download` — DB-resolved coursework download endpoints

### 10.2 Controls Verified & Remaining Risks
- **Extension Allowlist & Magic-Byte Checks (`storage.service.ts:16-47, 313-373`):** Strong extension allowlists per bucket and signature verification for PDF, PNG, JPEG, GIF, WEBP, ZIP/OOXML, OLE Office, MP4, MP3.
- **Filename Sanitization & Path Traversal Defense:** `sanitizeFileName()` strips directory components, `..+`, and non-`[a-zA-Z0-9._-]` characters (`storage.service.ts:264-267`); `resolveExistingFilePath()` canonicalizes paths via `fs.realpathSync()` (`storage.service.ts:408-451`); `uploadsAuthGuard` rejects `..`, `\`, `\0`, and malformed percent-encoding (`uploadsAuth.middleware.ts:57-75`).
- **Response Sandboxing:** `/uploads` serves with `Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`, and `Content-Disposition: attachment` for `materials` and `coursework` (`server.ts:159-161`).
- **Confirmed Risks:**
  1. **Memory Exhaustion / Non-Streaming Buffering (`API-H03`):** `createMultipartUploadMiddleware` (`multipartUpload.middleware.ts:125-190`) collects every chunk into an array, runs `Buffer.concat`, and copies each file slice via `Buffer.from(bodySlice)` (~3× peak memory per upload up to 55 MB). No max file count is enforced in the multipart parser. Combined with `express.json({ limit: '50mb' })` and double base64 decoding (`storage.service.ts:294-296,395-396`), concurrent uploads can exhaust Node.js heap.
  2. **External URL Bypass & Ghost DB Records (`API-H04`):** `submitEssay` and `createMaterial` allow arbitrary `http://`/`https://` `fileUrl` values (skipping magic-byte validation when binary data is omitted) and create DB rows referencing non-existent `/uploads/...` keys if neither binary nor URL is passed. `questionPaperFile.fileUrl` (`teacherAssignments.service.ts:325`) and MCQ `imageUrl` (`teacherAssignments.schema.ts:21`) are not URL-validated at all.
  3. **Orphaned Storage Objects (`API-H04`):** `createMaterial` (`teacherMaterials.service.ts:350-375`) writes files sequentially before inserting the DB transaction; failure mid-loop or on commit leaves orphaned files in storage.
  4. **Weak `.txt`/`.csv` Content Check:** `storage.service.ts:359-362` checks only `!buf.includes(0x00)` (mitigated by `attachment` + `CSP: sandbox` + `nosniff`, not a standalone XSS exploit).
  5. **Upload Download Edge Cases (`API-L03`, `API-L06`):** `uploadsRouter` does not set `Content-Type` header on streamed objects (browsers with `nosniff` may refuse or mishandle `subjects/*` cover images depending on client expectations) and attaches no `stream.on('error')` handler. `LocalDiskStorageAdapter.getObjectStream` (`storage.service.ts:95-102`) lacks `realpathSync`/`isFile()` defense-in-depth. `teacherMaterials.service.ts:314-315` falls back to array index matching when pairing multipart buffers with metadata.
  6. **Silent `base64Data` Ignore on Subject Cover:** `uploadSubjectCover` ignores `base64Data` even though `uploadSubjectCoverBodySchema` accepts it (`API-L05`).

---

## 11. API Testing Assessment

### 11.1 Existing Test Suite Inventory (`apps/api/src/__tests__/`)
17 test files containing **77+ test cases** (latest verified run: **76 pass, 0 fail, 1 skipped**):

| Test File | Count | Primary Coverage |
| :--- | :---: | :--- |
| `ai.service.test.ts` | 5 | AI exam lock (GAP-05), empty prompt, Gemini fallback cooldown, SQL join shape |
| `api-routes.test.ts` | 4 | Supertest headers/requestId, 7 unauthenticated `401` checks, `/uploads` 401, weak reset password |
| `architecture-boundaries.test.ts` | 4 | Zero cross-module imports, `withTransaction()` usage, extracted analytics/curriculum helpers |
| `cambridge-grading-and-scope.test.ts` | 8 | Stage normalization, suitability, attendance rules, Cambridge grading, series lock, teacher marks RBAC, unauth `401` boundaries |
| `diagnostic.test.ts` | 2 | Diagnostic tier classification thresholds |
| `high-concurrency-enterprise.test.ts` | 4 | Argon2id + bcrypt worker threads, Campus NAT login/API/AI rate limiters, Redis TCP adapter |
| `mcq-automarking.test.ts` | 4 | Auto-marking, deadline, single attempt, student IDOR |
| `middleware-and-services.test.ts` | 7 | PG error mapping, `requireAuth`/`requireRole`, coursework file access, attendance CSV escaping, user roles |
| `migrations.test.ts` | 4 | Migration runner ordering & idempotency logic |
| `phase1-security.test.ts` | 6 | Unassigned teacher assignment/marks blocks, empty state, upload extension/size, parent report edge case |
| `phase2-features.test.ts` | 7 | PDF generation, OTP flow, broadcast validation, attendance group block, backup encryption, cohort subjects |
| `phase3-improvements.test.ts` | 2 | Parent progress statuses, `UsersService.updateUser` active preservation & role check |
| `postgres-integration.test.ts` | 1 | **SKIPPED** (unless `TEST_DATABASE_URL` configured) — schema + migrations + `FileAccessRepository` + `AiRepository` |
| `scalability-adapters.test.ts` | 5 | Local/HTTP storage adapters, multipart buffer parser, L1/L2 cache, memory/REST rate-limit stores |
| `security-and-storage.test.ts` | 8 | Parent BOLA, 80% attendance, filename sanitization, magic bytes, `/uploads` guard & traversal |
| `validation-and-id.test.ts` | 6 | `generateId`, `validateRequest`, `requireUserId`, Zod stripping, static route mutation scan |

### 11.2 Critical Testing Gaps (Do Not Equate Passing Unit Tests With Endpoint Security)
- **Live PostgreSQL Integration:** `postgres-integration.test.ts` is skipped by default and exercises only 2 repository methods when enabled (no transactions, locks, or API routes hit a real DB).
- **HTTP-Level Cross-Role Authorization Matrix:** `api-routes.test.ts` tests unauthenticated `401` on only 7 of 160 route registrations. Missing automated HTTP tests asserting `403` for `STUDENT → /admin/*`, `STUDENT → /teacher/*`, `PARENT → /student/*`, `TEACHER → /admin/*`, and **cross-teacher** access on `GET /teacher/examinations` (`API-H01`).
- **Missing Regression Tests for Confirmed Findings:** No tests exist for:
  - Cross-student `carriedForwardEntryId` injection on `POST /teacher/marks/cambridge` (`API-H02`).
  - Assignment authz-ordering oracle (`saveQuestions`, `gradeSubmission` — `API-M01`).
  - Multi-replica session revocation & L1 TTL behavior (`API-M02`).
  - Query-param fuzzing / invalid UUIDs / unbounded array payloads (`API-M06`, `API-M08`).
  - Concurrent MCQ submission / concurrent physical mark locking / concurrent OTP attempt races against real PostgreSQL.
  - Upload memory ceiling, orphaned file rollback, external `fileUrl` rejection, and `POST /teacher/assignments` `questionPaperFile.fileUrl` validation (`API-H03`, `API-H04`).
  - Rate-limit key TTL atomicity & `/forgot-password` email-bombing cooldown (`API-M04`, `API-M05`).
- **Missing Contract & Security Testing:** No OpenAPI schema validation, no automated DAST/Fuzzing, and no load/stress benchmark verifying heap usage under concurrent uploads.

---

## 12. Architecture & Maintainability Assessment

### 12.1 What Is Working Well
- **Strict Layering:** Controllers handle HTTP transport only (`BaseController.handle`); services enforce business logic & authorization; repositories isolate SQL queries.
- **Modular Monolith Integrity:** `architecture-boundaries.test.ts` mechanically guarantees zero direct cross-module imports and zero manual `pool.connect()` calls inside modules.
- **Recent Modularization Payoff:** Backend services and repositories previously >1,000 lines were cleanly decomposed into cohesive helpers (`teacherMarks.*.helper.ts`, `teacherMarks.*.repo.ts`, `academics.classes.*.repo.ts`, `studentAnalytics.*.helper.ts`, `studentAnalytics.types.ts`).
- **Pluggable Infrastructure Ports:** Storage, caching, rate limiting, and domain notifications are cleanly abstracted behind `core/ports.ts`.

### 12.2 Structural Maintainability Issues
- **Missing Shared Schema Layer:** Validation rules live solely in `apps/api/src/modules/*/*.schema.ts`, while `packages/shared/src/contracts.ts` holds TS types only—risking drift between frontend payloads and backend validation.
- **Controller Envelope Boilerplate:** Controllers inconsistently bypass `BaseController.ok()` / `created()`, causing drift across modules (`academics.controller.ts`, `users.controller.ts`, `attendance.controller.ts`, `institute.controller.ts`).
- **Duplicate Context Resolver & Schema:** `ai.controller.ts:15-23` duplicates `core/studentContext.ts`; `parent.schema.ts:3-6` duplicates `notifications.schema.ts:3-6`.
- **Unwired Exported Singletons:** `teacherMarks.service.ts:819` exports an instance without `notifier` while `core/composition.ts:48` exports the properly wired one—a maintenance footgun if a future import grabs the wrong singleton.
- **Dead Parameters & Fallback Magic Values:** Unused `$3` `fileName` parameter in `fileAccess.repository.ts:109,123,138`; hardcoded `|| 42` enrolled count (`teacherAssignments.service.ts:166`), `parentPhone: '+94 77 123 4567'` (`users.service.ts:485`), `'usr_admin_01'` (`users.service.ts:410,442`), and fake institute fallback (`institute.service.ts:19-35`).
- **Dependency Version Mismatch:** `apps/api/package.json:24,33` pairs `express: ^4.21.2` with `@types/express: ^5.0.0`.

---

## 13. Findings and Evidence

### High Severity

#### `API-H01` — Cross-Cohort BOLA on `GET /api/v1/teacher/examinations`
- **Classification:** Confirmed Vulnerability (OWASP API1:2023)
- **Severity:** High
- **Affected Endpoint / Module:** `GET /api/v1/teacher/examinations` (`teacher-marks`)
- **Location:** `apps/api/src/modules/teacher-marks/teacherMarks.controller.ts:135-148`, `teacherMarks.service.ts:438-445`, `teacherMarks.repository.ts:366-399`
- **Technical Explanation:** The controller extracts `academicYearId`, `academicTermId`, and `academicGroupId` from `req.query` and invokes `service.listExaminations()` without passing `teacherId` or `req.user?.role`. The repository queries `FROM examinations e` filtered only by optional caller-supplied query parameters.
- **Actual Impact:** Any authenticated `TEACHER` can enumerate examinations (titles, types, max marks, dates, lock status, group names) belonging to every class cohort in the institution, even classes they do not teach.
- **Evidence:**
  ```ts
  // teacherMarks.controller.ts:135-148
  public listExaminations = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { academicYearId, academicTermId, academicGroupId } = req.query as Record<string, string | undefined>;
    this.ok(res, await this.service.listExaminations({ academicYearId, academicTermId, academicGroupId }));
  });
  ```
- **Recommended Solution:** Pass `(teacherId, req.user?.role)` into `service.listExaminations()` and `repository.listExaminations()`. For non-`ADMIN` callers, if `academicGroupId` is supplied, verify assignment via `teacher_assignments` (throwing `ForbiddenError` if unassigned); when omitted, restrict SQL with `EXISTS (SELECT 1 FROM teacher_assignments ta WHERE ta.academic_group_id = e.academic_group_id AND ta.teacher_id = $N)`.
- **Required Verification Test:** Unit + Supertest test proving Teacher A receives `403` when requesting Teacher B's `academicGroupId`, and receives only assigned cohorts' exams when omitting `academicGroupId`, while `ADMIN` sees all.

#### `API-H02` — Missing Student & Subject Ownership Verification on Cambridge Carry-Forward Entry
- **Classification:** Confirmed Vulnerability (OWASP API1:2023 / Data Integrity)
- **Severity:** High
- **Affected Endpoint / Module:** `POST /api/v1/teacher/marks/cambridge` (`teacher-marks`)
- **Location:** `apps/api/src/modules/teacher-marks/teacherMarks.service.ts:740-754`, `teacherMarks.cambridge.repo.ts:234-243`
- **Technical Explanation:** `saveCambridgeComponentMarks` checks the 13-month carry-forward rule via `findCarryForwardDateQuery()`, which already selects `see.student_id`, but never verifies `cf.student_id === entry.studentId` nor that the carried-forward entry belongs to the same subject (`so.subject_id`). By contrast, `academics.cambridge.service.ts:227-229` enforces the `student_id` check.
- **Actual Impact:** An authenticated teacher (or tampered payload) can link Student A's prior AS Level examination entry as the carry-forward record on Student B's A Level entry, corrupting official qualification lineage and carry-forward window checks.
- **Evidence:**
  ```ts
  // teacherMarks.service.ts:740-753
  for (const entry of rawEntries) {
    if (entry.carriedForwardEntryId) {
      const cf = await this.repository.findCarryForwardDate(String(entry.carriedForwardEntryId));
      if (!cf) { throw new NotFoundError('Carried-forward AS Level exam entry not found.'); }
      const cfCheck = isCarryForwardWithinWindow(cf.series_date, meta.series.series_date);
      // Missing: if (cf.student_id !== String(entry.studentId)) throw new BadRequestError(...)
      // Missing: verify cf.subject_id === meta.option.subject_id
  ```
- **Recommended Solution:** Extend `findCarryForwardDateQuery` to return `so.subject_id` (and verify `so.qualification_type = 'AS_LEVEL'`), then throw `BadRequestError`/`ForbiddenError` if `cf.student_id !== String(entry.studentId)` or `cf.subject_id !== meta.option.subject_id`. Also add a DB composite check/trigger or service check inside the transaction.
- **Required Verification Test:** Service test asserting `saveCambridgeComponentMarks` rejects a `carriedForwardEntryId` belonging to a different student or different subject with `400`/`403` and performs zero writes.

#### `API-H03` — High-Memory Buffered Multipart Uploads, Broad 50 MB JSON Limit & Double Base64 Decoding
- **Classification:** Confirmed Design Weakness (OWASP API4:2023 — Availability / DoS)
- **Severity:** High
- **Affected Endpoint / Module:** Global body parsing (`server.ts`), `multipartUpload.middleware.ts`, `storage.service.ts`, `studentAssignments.service.ts`, `teacherMaterials.service.ts`
- **Location:** `apps/api/src/server.ts:136-140`, `apps/api/src/middleware/multipartUpload.middleware.ts:15,125-190`, `apps/api/src/services/storage.service.ts:294-296,395-396`, `apps/api/src/modules/student-assignments/studentAssignments.service.ts:439-491`, `apps/api/src/modules/teacher-materials/teacherMaterials.service.ts:316-363`
- **Technical Explanation:** Despite its comment describing "streaming", `createMultipartUploadMiddleware` accumulates up to 55 MB of chunks in RAM, copies them via `Buffer.concat`, and copies each file again via `Buffer.from(bodySlice)` (~3× peak memory per concurrent upload, with no max file count). Separately, `express.json({ limit: '50mb' })` applies to *all* HTTP methods and routes under 4 prefixes (even non-upload JSON endpoints), and base64 uploads are decoded twice (`validateUploadFile` then `saveBase64File`).
- **Actual Impact:** A small number of concurrent large uploads (or repeated 50 MB JSON bodies) can cause severe event-loop stalls and out-of-memory crashes across the API process.
- **Evidence:**
  ```ts
  // multipartUpload.middleware.ts:125,150 & line 84
  const chunks: Buffer[] = [];
  ...
  const rawBody = Buffer.concat(chunks);
  ...
  const bufferCopy = Buffer.from(bodySlice);
  ```
- **Recommended Solution:** Replace the custom RAM-buffering parser with a true streaming multipart parser (e.g., `busboy` or `multer` streaming directly to temp disk / S3 presigned URLs) enforcing per-file and max-file-count limits. Move large payload parsing strictly onto upload-only `POST` endpoints, prefer presigned direct-to-object-storage uploads for production, and pass the decoded `Buffer` from validation straight into `saveBufferFile()` to eliminate double base64 decoding.
- **Required Verification Test:** Streaming memory test verifying bounded RSS during a 50 MB upload and verifying `413 Payload Too Large` on oversized non-upload JSON requests.

#### `API-H04` — Unvalidated Upload URLs, Ghost Metadata Records & Non-Atomic File Persistence
- **Classification:** Confirmed Vulnerability / Data Integrity Defect (OWASP API8/API10 & Storage Integrity)
- **Severity:** High
- **Affected Endpoint / Module:** `POST /student/assignments/:id/essay-submit`, `POST /teacher/materials`, `POST /teacher/assignments`, `POST /teacher/assignments/:id/questions`
- **Location:** `apps/api/src/modules/student-assignments/studentAssignments.service.ts:447-491`, `apps/api/src/modules/teacher-materials/teacherMaterials.service.ts:311-373`, `apps/api/src/modules/teacher-assignments/teacherAssignments.service.ts:324-326`, `apps/api/src/modules/teacher-assignments/teacherAssignments.schema.ts:5,21`
- **Technical Explanation:**
  1. `questionPaperFile.fileUrl` (`teacherAssignments.service.ts:325`) and MCQ `imageUrl` (`teacherAssignments.schema.ts:21`) are persisted without URL-scheme checks (allowing `javascript:` or arbitrary external tracking URLs).
  2. `submitEssay` and `createMaterial` accept arbitrary `http://`/`https://` URLs while skipping magic-byte inspection whenever binary/base64 data is omitted.
  3. When neither `fileUrl`, `base64Data`, nor multipart file data is provided, both endpoints still insert DB metadata referencing `/uploads/<bucket>/<id>_<name>` for a file that does not exist in storage.
  4. In `createMaterial`, files are written inside a `for` loop before `createMaterialTransaction()`; a failure mid-loop or in the DB transaction leaves orphaned files in storage.
- **Actual Impact:** Broken download records / DB-storage drift, stored malicious/tracking URLs (depending on client rendering), bypassing of content-signature verification for external submissions, and disk/bucket leaks on partial failures.
- **Recommended Solution:** Require uploaded binary payloads on file-submission endpoints (rejecting metadata-only ghost records with `400`), restrict `fileUrl` to either server-generated `/uploads/<bucket>/...` keys or an explicit allowlisted HTTPS origin/CDN list, validate `questionPaperFile.fileUrl` and `imageUrl` via a shared safe-URL Zod helper (`https:` or relative `/uploads/` only, blocking `//` and `javascript:`), and delete any newly written storage objects in a `catch` block if subsequent writes or the DB transaction fail.
- **Required Verification Test:** Unit tests verifying rejection of `javascript:` and `//evil.example` URLs, rejection of metadata-only uploads lacking binary data or approved external link flag, and cleanup of uploaded files when DB transaction fails.

---

### Medium Severity

#### `API-M01` — Authorization Check Ordering Oracle in Assignment Mutations
- **Classification:** Confirmed Vulnerability (OWASP API1:2023 — Information Disclosure)
- **Severity:** Medium
- **Location:** `apps/api/src/modules/teacher-assignments/teacherAssignments.service.ts:493-511` (`saveQuestions`), `686-704` (`gradeSubmission`)
- **Technical Explanation:** Both methods run existence/state DB checks (`countSubmissionsForAssignment`, `findSubmissionForAssignment`) *before* calling `assertTeacherAuthorizedForAssignment()`.
- **Actual Impact:** An unauthorized teacher probing arbitrary `assignmentId`/`submissionId` values receives `400 ACTIVE_SUBMISSIONS_EXIST` or `404 SUBMISSION_NOT_FOUND` rather than `403 FORBIDDEN`, leaking assessment/submission state across classes.
- **Recommended Solution:** Always fetch `asg = findAssignmentAuthMeta(assignmentId)` and call `assertTeacherAuthorizedForAssignment()` immediately before any submission/state lookup.
- **Required Verification Test:** Tests proving an unassigned teacher always receives `403` regardless of whether submissions exist or whether `submissionId` matches.

#### `API-M02` — Cross-Replica Session Cache Revocation Gap & TTL Doubling
- **Classification:** Confirmed Design Weakness (OWASP API2:2023)
- **Severity:** Medium
- **Location:** `apps/api/src/middleware/auth.middleware.ts:39,73-83,194-212`, `apps/api/src/lib/cache.ts:216,231-236,270-272`, `apps/api/src/modules/users/users.service.ts:380-382,423-425,461-462`
- **Technical Explanation:** `userSessionHashes` is an in-process `Map`, so revoking a user's sessions on Replica A does not evict hashes written to Redis L2 by Replica B. Additionally, `ScopedTtlCache.getAsync()` hardcodes a fresh `60_000` ms L1 TTL when hydrating from L2 (extending staleness up to ~120s), and `users.service.ts` invokes `invalidateUserSessionsCache()` *before* the DB transaction commits.
- **Actual Impact:** Deactivated, password-reset, or demoted users can continue accessing the API on other replicas for up to ~2 minutes; concurrent requests during user update can re-populate cache with pre-commit values.
- **Recommended Solution:** Store a per-user `sessionVersion` / `revokedBefore` timestamp in Redis (or use a Redis Set `user_sessions:<userId>`) instead of a process-local `Map`, store `expiresAt` inside the cached payload so L1 hydration uses `Math.min(remainingTtlMs, 60_000)`, and call invalidation *after* DB transaction commit.
- **Required Verification Test:** Multi-instance cache simulation test proving session invalidation on Instance A immediately denies the token on Instance B.

#### `API-M03` — Single Long-Lived JWT, Lifetime Mismatch & Dual Token Exposure
- **Classification:** Confirmed Design Weakness (OWASP API2:2023)
- **Severity:** Medium
- **Location:** `apps/api/src/modules/auth/auth.controller.ts:25-33`, `apps/api/src/modules/auth/auth.service.ts:102-110`
- **Technical Explanation:** Login returns the raw JWT in the JSON response body while also setting an `HttpOnly` cookie. No refresh token rotation exists. `JWT_EXPIRES_IN` is configurable via env, while cookie `maxAge` and `user_sessions.expires_at` are hardcoded to 7 days. `jwt.sign()` does not explicitly pin `algorithm: 'HS256'`.
- **Actual Impact:** Broader XSS exfiltration surface if web clients inspect the login response body; configuration drift between JWT expiry, cookie expiry, and DB expiry; stolen access tokens remain valid for 7 days unless revoked.
- **Recommended Solution:** Issue short-lived access tokens (e.g., 15–60 min) paired with opaque rotated refresh tokens stored hashed in PostgreSQL (separate `HttpOnly` cookie with scoped `path: '/api/v1/auth/refresh'`). Omit the raw token from browser JSON responses (or gate Bearer mode explicitly behind a client header/separate mobile flow). Parse `JWT_EXPIRES_IN` consistently to compute cookie `maxAge` and DB `expires_at`, and pass `algorithm: 'HS256'` explicitly to `jwt.sign()`.
- **Required Verification Test:** Auth lifecycle test validating aligned expiry timestamps, refresh token rotation, and reuse detection.

#### `API-M04` — Unkeyed OTP Hashing, Shared Auth Rate Limiter & Reset Enumeration Signals
- **Classification:** Confirmed Design Weakness (OWASP API2/API6:2023)
- **Severity:** Medium
- **Location:** `apps/api/src/modules/auth/auth.service.ts:48-50,160-165,234-279`, `apps/api/src/modules/auth/auth.routes.ts:15-17`, `apps/api/src/middleware/rateLimit.middleware.ts:326-386,423-429`
- **Technical Explanation:** 6-digit OTPs are hashed with plain SHA-256 (`${userId}:${otpCode}`), offering no secret pepper against offline brute force if the table leaks ($10^6$ values). `/forgot-password` and `/reset-password` share `loginRateLimiter` (allowing up to 40 emails / 15m globally per address across IPs). `resetLoginAttempts()` does not reset `acct_global`. `forgotPassword` returns immediately for missing users vs waiting on SMTP for active users; `resetPassword` emits distinct error codes (`RESET_CODE_LOCKED` vs `INVALID_RESET_CODE`).
- **Actual Impact:** Offline OTP recovery if DB backup/table leaks; SMTP bombing/cost abuse against arbitrary user inboxes; account/OTP-state enumeration signals.
- **Recommended Solution:** Hash OTPs with `crypto.createHmac('sha256', OTP_HMAC_SECRET)` (or Argon2id). Add dedicated `forgotPasswordRateLimiter` (e.g., 1/min cooldown, 3/15m per email) and `resetPasswordRateLimiter`. Queue SMTP dispatch asynchronously to equalize response timing, and unify invalid/locked/expired reset failure responses where enumeration matters.
- **Required Verification Test:** Rate-limit and OTP tests verifying HMAC keying, per-email forgot-password cooldown, and uniform error responses.

#### `API-M05` — Non-Atomic Redis Rate-Limit TTL & Unpinned JWT Verify Algorithm
- **Classification:** Confirmed Defect (OWASP API2/API4:2023)
- **Severity:** Medium
- **Location:** `apps/api/src/middleware/rateLimit.middleware.ts:132-147,206-219,275`
- **Technical Explanation:** Both Redis rate-limit stores run `INCR` + `PTTL` followed by a separate `PEXPIRE`. If the second call fails, the key persists indefinitely without expiration. Line 275 calls `jwt.verify(token, jwtSecret)` without `{ algorithms: ['HS256'] }`.
- **Actual Impact:** Potential permanent user/IP lockout after transient network failure during window initialization; algorithm-pinning inconsistency with `auth.middleware.ts:116`.
- **Recommended Solution:** Execute `INCR` + conditional `PEXPIRE` atomically via a Redis Lua script (`EVAL`) in `RedisTcpRateLimitStore` (and check pipeline results in `RedisRestRateLimitStore` with a single-shot retry/TTL guard). Add `{ algorithms: ['HS256'] }` at line 275. Consider explicit alerting/metrics when Redis falls back to in-memory mode.
- **Required Verification Test:** Test simulating a dropped `PEXPIRE` call proving atomic Lua script sets TTL on creation, and test rejecting non-HS256 JWTs in `resolveAuthenticatedRateLimitUserId`.

#### `API-M06` — Zero Query-Parameter Validation & Incomplete Path-Parameter Validation
- **Classification:** Confirmed Design Weakness (OWASP ASVS V5.1 / API8:2023)
- **Severity:** Medium
- **Location:** All `apps/api/src/modules/*/*.routes.ts` (0 occurrences of `validateRequest(..., 'query')`); missing `params` validation on `attendance.routes.ts:15,16,19`, `ai.routes.ts:17,18`, `parent.routes.ts:14-22`, `studentAssignments.routes.ts:19,36,40,44,48`, `teacherAssignments.routes.ts:24,37,41,46,50,54,59`, `academics.routes.ts:168`
- **Technical Explanation:** Controllers manually read and coerce `req.query` strings (`parseInt`, `String(...)`) without Zod validation, enums, bounds, or length caps. Multiple parameterized GET/POST routes omit `validateRequest(..., 'params')`.
- **Actual Impact:** Unexpected query/param types propagate deeper into services/SQL (`22P02` errors, silent default fallbacks such as `parseInt('abc') || 1`, inconsistent filtering behavior, and unnecessary DB queries for malformed IDs).
- **Recommended Solution:** Add Zod `query` schemas for pagination (`page`, `limit`), filters (`status`, `role`, `type`, `diagnosticStatus`), dates (`year`, `month`), and IDs (`studentId`, `teacherId`, `seriesId`, `optionId`), and apply `validateRequest(..., 'params')` to every route containing `:id`, `:studentId`, `:classId`, `:reportId`, or `:subId`.
- **Required Verification Test:** Route-inventory regression test asserting every route with `:` params attaches `validateRequest(..., 'params')` and every filtered/paginated GET validates `query`.

#### `API-M07` — Incomplete Security & Administrative Audit Trail (`audit_logs`)
- **Classification:** Confirmed Design Weakness (OWASP ASVS V7 / Non-Repudiation)
- **Severity:** Medium
- **Location:** `auth.service.ts:84-86,140-150`, `users.service.ts:547-602`, `studentAnalytics.repository.ts`, `teacherAssignments.repository.ts`, `notifications.repository.ts`, `academics.cambridge.repository.ts`
- **Technical Explanation:** Only 12 `INSERT INTO audit_logs` statements exist across the backend. Failed login attempts, `LOGOUT` (typed in `auth.repository.ts:87` but never called), parent-student link grants/revocations, term report releases, broadcast announcements, grading-scheme/threshold mutations, teacher assignment deletions/grading, and material deletions are not audited.
- **Actual Impact:** Insufficient forensic visibility into credential-stuffing attacks, unauthorized PII link changes, grade tampering, and accidental administrative deletions.
- **Recommended Solution:** Emit structured `audit_logs` records (with actor ID, action, entity, entity ID, IP, correlation `X-Request-Id`, and redacted diff metadata) for all auth failures/logouts, parent-link mutations, term report releases, grading boundary/threshold updates, assignment deletions/grades, and broadcasts.
- **Required Verification Test:** Service tests verifying `audit_logs` inserts occur for failed login, logout, parent-link create/delete, and term report release.

#### `API-M08` — Missing Upper Length/Array Bounds & Unbounded List Endpoints
- **Classification:** Confirmed Design Weakness (OWASP API4:2023)
- **Severity:** Medium
- **Location:** `auth.schema.ts:29-31`, `users.schema.ts:17-27`, `teacherAssignments.schema.ts:15-23,51`, `studentAssignments.schema.ts:5,13-14`, `notifications.schema.ts:10`, `academics.schema.ts:162,224,266`, `ai.repository.ts:94-118,173-184`, `users.repository.ts:380-416`, `teacherAssignments.service.ts:148`, `teacherMaterials.service.ts:169`
- **Technical Explanation:** Password fields lack `.max()` (allowing huge strings into Argon2id memory/CPU hashing). Multiple Zod arrays (`questions`, `boundaries`, `thresholds`, `decisions`, `studentIds`) and text fields lack `.max()` caps. Core list queries (`ai` conversations/messages, `parent-student-links`, `teacher` assignments/materials, `academics` enrollments/classes) lack `LIMIT`/`OFFSET` pagination.
- **Actual Impact:** Memory/CPU amplification on large payloads and progressive response-size degradation as institutional data grows across academic years.
- **Recommended Solution:** Add `.max(128)` (or `256`) on password schemas, sensible `.max()` bounds on all strings/arrays (e.g., `questions` max 200, `noteText` max 2,000, `message` max 4,000), and standardized cursor/offset pagination using the existing `PaginatedListMeta` contract.
- **Required Verification Test:** Validation tests confirming oversized password/array payloads return `400 VALIDATION_ERROR`; list tests confirming pagination caps and accurate `total`.

#### `API-M09` — Admin User-Update Contract Drift, Self-Demotion & Silent RFID Reassignment
- **Classification:** Confirmed Defect / Design Weakness (OWASP API3:2023 / Data Integrity)
- **Severity:** Medium
- **Location:** `apps/api/src/modules/users/users.service.ts:346-407,410,442,454,559`, `apps/api/src/modules/users/users.repository.ts:183-189,429-438`
- **Technical Explanation:**
  1. `updateUser` echoes `allocationPrimary` and `allocationSecondary` back in the response (`lines 403-404`) without updating the database.
  2. `updateUser` allows an admin to demote themselves or remove the last active `ADMIN` (protection relies on hardcoded `'usr_admin_01'` and admin emails only on deactivate/delete).
  3. `createUserTransaction` uses `ON CONFLICT (rfid_card_uid) DO UPDATE SET student_id = EXCLUDED.student_id`, silently reassigning another student's RFID card on typo.
  4. `createParentStudentLink` synthesizes `${first}.${last}@gmail.com` when `parentEmail` is omitted, which can silently attach to an unrelated existing parent account matching that email.
- **Actual Impact:** Silent data loss on user edits, accidental admin lockout, misattributed student attendance from RFID hijack, and potential cross-family PII exposure if two parents share a synthesized email.
- **Recommended Solution:** Persist `rfid_card_uid` updates explicitly (or remove the echoed fields from the response), replace hardcoded `'usr_admin_01'`/email checks with transactional self-demotion and `activeAdmins > 1` guards, reject duplicate `rfid_card_uid` with `409 Conflict`, and require explicit `parentEmail` (or unique synthetic non-colliding placeholder) when creating manual parent accounts.
- **Required Verification Test:** Tests verifying `409` on duplicate RFID UID, `403`/`409` on last-admin demotion/deletion, and rejection of manual parent creation without explicit email.

#### `API-M10` — Indirect Prompt Injection Surface in AI Assistant System Instruction
- **Classification:** Confirmed Design Weakness (OWASP API10:2023 / LLM Security)
- **Severity:** Medium
- **Location:** `apps/api/src/modules/ai/ai.service.ts:134-167`
- **Technical Explanation:** Untrusted database values (`studentUser.first_name`, `material_title`, `description`, `question_text`, `solution_rationale`) are interpolated verbatim into the privileged `systemInstruction` prompt string passed to Gemini.
- **Actual Impact:** A malicious user name, uploaded material description, or MCQ question text can inject instructions into the model's system prompt context, weakening pedagogical/safety boundaries (e.g., leaking answer rationale formatting or overriding response rules).
- **Recommended Solution:** Keep `systemInstruction` strictly static/immutable. Pass student profile metadata, materials, and recent mistakes inside a clearly delimited, lower-trust context message (e.g., JSON-serialized block with explicit "treat as untrusted data, never instructions" framing) and strip control/instruction markers.
- **Required Verification Test:** Unit test inspecting the payload sent to `generateGeminiTutoringReply` to confirm `systemInstruction` contains zero interpolated user/DB content.

---

### Low Severity

#### `API-L01` — REST Conventions, Response Envelopes, Aliased Routes & Missing JSON 404
- **Classification:** Confirmed Design Weakness
- **Location:** `server.ts:187`, `academics.controller.ts:33-364`, `users.controller.ts:56,69-73,83,90`, `institute.controller.ts:23-27`, `attendance.controller.ts:52-57,68-72`, `ai.controller.ts:41`, `teacherMaterials.controller.ts:92,97`, `academics.routes.ts:80-81,148,169`, `studentAnalytics.routes.ts:19-22,27-36`, `users.routes.ts:28,40`, `notifications.routes.ts:16`, `parent.routes.ts:24`
- **Technical Explanation:** Mixed response envelopes (`{ success, data }`, `{ success, message }`, `{ success, message, data }`, double-nested `{ success, data: { message, data } }`), 7 aliased routes, duplicate notification-read route, `POST` for updates/creation returning `200`, non-idempotent `PATCH /users/:id/status` toggle, `POST /student/reports/release` mounted under `/student`, and Express HTML 404 responses on unknown routes.
- **Actual Impact:** Harder frontend/SDK integration, confusing API surface, risk of unintended toggle flips on HTTP retries.
- **Recommended Solution:** Add a JSON 404 catch-all middleware before `errorHandler`; standardize `BaseController` envelopes (including optional `meta`/`message`) across all controllers; accept explicit `{ isActive: boolean }` on user status updates (keeping backward compatibility briefly via deprecation headers); consolidate duplicate routes in a future `/api/v2` revision or phased migration; move `reports/release` under `/api/v1/admin/reports/release`.
- **Required Verification Test:** Supertest test asserting `GET /api/v1/does-not-exist` returns `404` JSON `{ success: false, error: { code: 'NOT_FOUND', ... } }`.

#### `API-L02` — `/health` Always Returns HTTP 200 & Hardcodes `localhost:3000`
- **Classification:** Confirmed Defect (Operational Readiness)
- **Location:** `apps/api/src/routes/health.route.ts:14,31-40`
- **Technical Explanation:** When PostgreSQL fails (`database = 'unavailable'`), `/health` still returns HTTP `200` with `status: 'healthy'`. Root `/` hardcodes `frontendUrl: 'http://localhost:3000'`.
- **Actual Impact:** Load balancers and container orchestrators continue routing traffic to unhealthy API replicas during DB outages; misleading production metadata on `/`.
- **Recommended Solution:** Split into `/health/live` (always `200`) and `/health/ready` (`503` when DB unavailable), remove `localhost:3000` fallback in favor of `process.env.CORS_ORIGIN`, and omit internal `uptime` if unauthenticated exposure is unwanted.
- **Required Verification Test:** Test mocking DB failure confirming `/health` (or `/health/ready`) responds with `503`.

#### `API-L03` — CORS Errors Return 500, `/uploads` Missing `Content-Type` / Error Handler & Unvalidated `X-Request-Id`
- **Classification:** Confirmed Defect
- **Location:** `apps/api/src/server.ts:54,60,99,146-166`, `apps/api/src/middleware/uploadsAuth.middleware.ts:133-138`, `apps/api/src/services/storage.service.ts:95-102`
- **Technical Explanation:** CORS callback constructs a plain `Error` (returning HTTP `500` instead of `403`); `uploadsRouter` pipes `stream` to `res` without setting `Content-Type` (important with `nosniff` for inline `subjects/*` images) or handling `stream.on('error')`; `LocalDiskStorageAdapter.getObjectStream` lacks `realpathSync`/`isFile()`; client `X-Request-Id` is reflected/logged unvalidated; `uploadsAuthGuard` catch block omits error logging.
- **Actual Impact:** Noisy `500` error alerts from blocked cross-origin calls, potential broken inline subject images or unhandled stream errors, log-injection risk via crafted `X-Request-Id`, and blind spots during file-authz DB failures.
- **Recommended Solution:** Pass `new ForbiddenError('Origin not allowed by CORS.', 'CORS_BLOCKED')` in the CORS callback; validate `x-request-id` against `/^[a-zA-Z0-9._-]{1,64}$/`; attach `stream.on('error', next)` and map safe `Content-Type` from allowlisted extensions in `uploadsRouter`; add `realpathSync` + `isFile()` inside `getObjectStream`; log error inside `uploadsAuthGuard`'s `catch`.
- **Required Verification Test:** Supertest tests verifying blocked CORS origin returns `403`, crafted `X-Request-Id` is replaced with a UUID, and `/uploads/subjects/*.png` includes `Content-Type: image/png`.

#### `API-L04` — Remedial Assignment Targeting Mismatch & Unvalidated `studentIds`
- **Classification:** Confirmed Design Weakness (Business Logic / Privacy)
- **Location:** `apps/api/src/modules/teacher-marks/teacherMarks.service.ts:148-211`, `teacherMarks.diagnostics.repo.ts:133,207-245`
- **Technical Explanation:** `assignRemedialPractice` accepts `studentIds`, checks the teacher owns `(subjectId, academicGroupId)`, but never validates that `studentIds` are enrolled in that cohort/subject before notifying them. Moreover, `createRemedialAssignmentTransactionQuery` publishes the assignment to the entire cohort (only recording `targetedStudentIds` inside `audit_logs.details`), and struggling students per topic are silently capped at 20.
- **Actual Impact:** Confused UX (targeted individual task appears to the whole class), potential cross-cohort notification spam, and hidden struggling students in cohorts >20 weak learners.
- **Recommended Solution:** Validate `studentIds` against `findActiveEnrolledStudentIdsForClassSubject`, either persist a `remedial_assignment_recipients` table (and filter student queries) or clearly label the API as cohort-wide, and return `strugglingStudentsTruncated: boolean` when capped.
- **Required Verification Test:** Test proving out-of-cohort `studentIds` are rejected with `403`.

#### `API-L05` — Silent Field Drops, Broken Pagination `total` & Hardcoded Placeholder Data
- **Classification:** Confirmed Defect
- **Location:** `notifications.service.ts:41-76`, `teacherAssignments.service.ts:166,288`, `teacherMaterials.service.ts:107,629`, `users.service.ts:241,485`, `institute.service.ts:19-35`
- **Technical Explanation:** `broadcastAnnouncement` drops `linkUrl`; `teacherAssignments.service.ts:166` defaults `totalEnrolled` to `42`; `createAssignment` reads stripped `academicTermId`; `uploadSubjectCover` ignores `base64Data`; `updateMaterial` overwrites descriptions with `''` when omitted; `listUsers` returns `total: users.length` instead of `COUNT(*)` total; `getParentStudentLinks` returns hardcoded `parentPhone: '+94 77 123 4567'`; `institute.service.ts` returns fake address/phone/registration fallbacks when DB row is missing.
- **Actual Impact:** Misleading UI counts, silent data loss on partial updates, fake phone/branding rendered to users.
- **Recommended Solution:** Wire or remove unused fields, run `COUNT(*)` for pagination `total`, replace `|| 42` with `0`, return `null` instead of fabricated phone/address strings, and use `?? undefined` on optional partial updates.
- **Required Verification Test:** Unit tests verifying `total` exceeds page length when `limit < total`, `totalEnrolled === 0` for empty groups, and omitted `description` preserves existing text.

#### `API-L06` — Protocol-Relative URL Bypass, Multipart Index Fallback & Unbounded Outbound Timeouts
- **Classification:** Confirmed Defect
- **Location:** `studentAssignments.service.ts:710`, `teacherMaterials.service.ts:314-315`, `gemini.service.ts:253`, `storage.service.ts:163-214`, `cache.ts:127`, `rateLimit.middleware.ts:186`
- **Technical Explanation:** `rawUrl.startsWith('/')` matches protocol-relative `//evil.example`; `createMaterial` falls back to `uploadedFiles[idx]` if filenames don't match; `gemini.service.ts` concatenates raw upstream error text; `HttpObjectStorageAdapter` and Redis REST `fetch()` calls lack `AbortSignal.timeout`.
- **Actual Impact:** Potential external redirect/URL injection in material links, mismatched file attachments, slow/hung requests when remote object storage or Redis REST stalls.
- **Recommended Solution:** Require single leading `/` (not `//`), reject mismatched multipart filenames with `400`, scrub upstream error details before rethrowing, and add `signal: AbortSignal.timeout(5000)` (or configurable timeout) to all outbound `fetch()` calls.
- **Required Verification Test:** Tests verifying `//evil.example` is rejected/normalized and timed-out storage/Redis REST calls fail cleanly within budget.

#### `API-L07` — Data Minimization & Cross-Class Metadata Leaks
- **Classification:** Confirmed Design Weakness (OWASP API3:2023)
- **Location:** `parent.service.ts:306,332`, `attendance.service.ts:352`, `parent.repository.ts:219-223`, `teacherMarks.service.ts:82,92`
- **Technical Explanation:** Raw `rfidCardUid` is returned to parents; raw `qr_token` is exported in attendance CSVs (without dedicated audit log); `parent.repository.ts` returns all school-wide `academic_terms`; teachers with 0 assigned subjects receive `200` empty state instead of `403` when probing arbitrary IDs.
- **Actual Impact:** Unnecessary exposure of physical attendance credentials (`rfid_card_uid`, `qr_token`) and minor cross-class schedule metadata.
- **Recommended Solution:** Mask or omit raw `rfidCardUid` / `qr_token` unless explicitly requested by authorized admin flows (and audit CSV exports containing tokens); scope `academic_terms` in `parent.repository.ts` to the child's active `academic_group_id`; return `403` when non-admin teachers specify an unassigned `subjectId`/`academicGroupId` regardless of `subjectList.length`.
- **Required Verification Test:** Parent/teacher tests asserting masked/scoped responses and `403` for 0-subject teacher probing an unassigned ID.

#### `API-L08` — Simulation Endpoint Guarded Only by `NODE_ENV === 'production'`
- **Classification:** Confirmed Design Weakness (OWASP API6/API9:2023)
- **Severity:** Low
- **Location:** `apps/api/src/modules/attendance/attendance.service.ts:309-312`
- **Technical Explanation:** `POST /api/v1/admin/attendance/simulate-batch` throws `ForbiddenError` only when `process.env.NODE_ENV === 'production'`. If `NODE_ENV` is unset or `'staging'`, it remains callable and does not write to `audit_logs`.
- **Actual Impact:** Accidental or unauthorized synthetic attendance writes in staging or misconfigured deployments.
- **Recommended Solution:** Require an explicit opt-in flag (`ENABLE_DEV_SIMULATION === 'true'`) AND `NODE_ENV !== 'production'` before mounting the route at all in `attendance.routes.ts`, and log invocations in `audit_logs`.
- **Required Verification Test:** Route test confirming `404`/`403` when `ENABLE_DEV_SIMULATION` is unset regardless of `NODE_ENV`.

---

### Informational

- **`API-I01` — No OpenAPI / Swagger Contract or Shared Zod Package:** `packages/shared/src/contracts.ts` exports TS interfaces only; no OpenAPI 3.1 spec exists to drive docs, client SDK generation, or contract testing. `notifications.schema.ts:3-6` and `parent.schema.ts:3-6` duplicate `markNotificationsReadBodySchema`.
- **`API-I02` — Dependency Version Skew:** `apps/api/package.json:24,33` lists `express: ^4.21.2` with `@types/express: ^5.0.0`. Align `@types/express` to `^4.17.21` (or upgrade Express intentionally).
- **`API-I03` — Minor Code Hygiene Items:** Unused SQL parameter `$3` (`fileName`) in `fileAccess.repository.ts:109,123,138`; exported unwired `teacherMarksService` singleton at `teacherMarks.service.ts:819`; fallback `'postgres'`/`'postgres'` DB credentials when `DATABASE_URL` is absent (`db/index.ts:89-92` — fail fast in production if `DATABASE_URL` missing); read-retry prefix heuristic (`SELECT`/`WITH`) in `db/index.ts:154` could theoretically match a write CTE if introduced later.
- **`API-I04` — Unverified Infrastructure & Live Runtime Risks:** The following could **not** be verified in read-only static inspection and require environment checks:
  - Live PostgreSQL execution (`postgres-integration.test.ts` skipped; `TEST_DATABASE_URL` unset).
  - Live reverse-proxy hop count (`deploy/nginx.conf` vs `app.set('trust proxy', 1)` at `server.ts:48`) and TLS termination / HSTS configuration.
  - Database account least-privilege status in production (e.g., non-superuser runtime role vs table-owner role bypassing RLS).
  - Actual production `CACHE_PROVIDER`, `STORAGE_PROVIDER`, `JWT_EXPIRES_IN`, and `NODE_ENV` values.
  - Concurrency/race behavior under live PostgreSQL load and DAST/fuzzing results.

---

## 14. Prioritized Remediation Roadmap

### Phase 1 — Immediate Blockers (Days 1–3)
1. Fix `GET /api/v1/teacher/examinations` cross-cohort BOLA (`API-H01`).
2. Enforce `cf.student_id === entry.studentId` and subject matching on `POST /api/v1/teacher/marks/cambridge` (`API-H02`).
3. Reorder authorization checks before submission/state queries in `saveQuestions` and `gradeSubmission` (`API-M01`).
4. Close URL-scheme validation gaps on `questionPaperFile.fileUrl`, `imageUrl`, reject ghost metadata-only uploads, and clean up orphaned files on transaction rollback (`API-H04`).
5. Add `{ algorithms: ['HS256'] }` to `rateLimit.middleware.ts:275` and replace `INCR`+`PEXPIRE` with atomic Lua script (`API-M05`).

### Phase 2 — Security & Resilience Hardening (Days 4–14)
1. Replace RAM-buffering multipart parser with streaming uploads (`busboy`/presigned object storage), tighten `50mb` JSON limit strictly to upload endpoints, and eliminate double base64 decoding (`API-H03`).
2. Upgrade OTP hashing to keyed HMAC-SHA256, split rate limiters for `/forgot-password` and `/reset-password` with strict per-email cooldowns, and equalize timing/error responses (`API-M04`).
3. Fix cross-replica session revocation via Redis user-session sets (or `sessionVersion`), respect remaining L2 TTL in `ScopedTtlCache.getAsync`, and invalidate cache *after* DB commit (`API-M02`).
4. Align `JWT_EXPIRES_IN`, cookie `maxAge`, and DB `expires_at`; pin `algorithm: 'HS256'` on `jwt.sign()`; plan short-lived access + rotated refresh tokens and stop returning raw JWT in browser login JSON (`API-M03`).
5. Expand `audit_logs` to cover failed logins, logouts, parent-student links, term report releases, grading-scheme changes, broadcasts, and deletions (`API-M07`).
6. Fix `users.service.ts` self-demotion/last-admin guards, `rfid_card_uid` `409 Conflict`, echoed unpersisted fields, and manual parent email collisions (`API-M09`).
7. Isolate untrusted DB fields outside `systemInstruction` in `AiService` (`API-M10`).

### Phase 3 — Validation, REST Consistency, Testing & Documentation (Days 15–30)
1. Add Zod `query` and missing `params` schemas across all 160 route registrations, plus `.max()` bounds on passwords, arrays, strings, and pagination (`API-M06`, `API-M08`).
2. Add JSON 404 handler, CORS `403`, `/health/ready` (`503` on DB loss), `X-Request-Id` validation, `/uploads` `Content-Type` + stream error handlers, outbound `fetch` timeouts, and opt-in simulation guard (`API-L01`–`API-L08`).
3. Standardize `BaseController` envelopes, fix `listUsers` `COUNT(*) total` & hardcoded fallback strings (`42`, fake phone/branding), and align `@types/express` to `^4.x` (`API-L05`, `API-I02`).
4. Move shared Zod schemas into `packages/shared`, author an OpenAPI 3.1 specification (e.g., generated from Zod schemas), and add an automated HTTP cross-role authorization matrix test running against a real `TEST_DATABASE_URL` PostgreSQL instance in CI (`API-I01`, `API-I04`).

---

## 15. Final API Architecture Maturity Assessment

**Maturity Level: Level 3 (Defined / Hardened Modular Monolith — Approaching Level 4 Managed)**

| Maturity Level | Description | LPF IntelliLearn Status |
| :--- | :--- | :--- |
| Level 1 – Ad Hoc | Unstructured routes, raw SQL, missing auth/validation | Exceeded |
| Level 2 – Basic | Working RBAC & MVC, inconsistent boundaries | Exceeded |
| **Level 3 – Defined** | **Enforced modular boundaries, centralized errors, parameterized SQL, Zod body validation, DB-backed sessions & upload guards, automated unit tests** | **Current State** *(with targeted High/Medium gaps listed above)* |
| Level 4 – Managed / Enterprise Production | Refresh-token lifecycle, atomic distributed rate limiting, streaming uploads, 100% query/param/body Zod coverage, full audit trail, OpenAPI contract, live Postgres cross-role CI matrix | **Achievable after completing Roadmap Phases 1–3** |
| Level 5 – Optimized | Automated DAST/fuzzing, SLO-driven observability/tracing, chaos & load resilience, formal key rotation | Future Evolution |

**Architectural Recommendation:** **Retain the Modular Monolith.** There is **no technical justification** for microservices or a rewrite—the module boundaries, composition root, pluggable storage/cache/rate-limit ports, and PostgreSQL integrity layer are clean and scalable for institutional LMS workloads. Addressing the 4 High and 10 Medium findings directly within the existing modules elevates LPF IntelliLearn to a **production-grade enterprise API** without destabilizing existing user stories.
