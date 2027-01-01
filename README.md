# LPF IntelliLearn (`SE-Project-23`)

> **Centralized Learning, Assessment, Analytics, and Academic Management Platform** built as a production-grade TypeScript monorepo with four role-isolated portals, a Modular Monolith API, OWASP-aligned defense-in-depth security, and a scoped Gemini AI Learning Assistant.

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Role-Based Portals & Core Capabilities](#2-role-based-portals--core-capabilities)
3. [Technology Stack](#3-technology-stack)
4. [System Architecture](#4-system-architecture)
5. [Security Architecture (OWASP-Aligned Defense-in-Depth)](#5-security-architecture-owasp-aligned-defense-in-depth)
6. [Team Scope & User Stories (`US-001` – `US-099`)](#6-team-scope--user-stories-us-001--us-099)
7. [Monorepo Workspace Layout](#7-monorepo-workspace-layout)
8. [Local Development & Setup](#8-local-development--setup)
9. [Verification, Testing & CI/CD](#9-verification-testing--cicd)
10. [Production Multi-Replica Deployment](#10-production-multi-replica-deployment)
11. [Formal Specifications, Diagrams & API Contract](#11-formal-specifications-diagrams--api-contract)

---

## 1. Introduction

**LPF IntelliLearn** is a full-stack Learning Management System (LMS) and Academic Administration platform engineered to unify day-to-day academic operations for educational institutes following structured curricula (including Cambridge Academic Stages, custom Academic Levels/Groups, Academic Years, and Terms).

Traditional academic workflows scatter learning materials, assignment marking, attendance logs, physical term exam marks, and parent reporting across disconnected spreadsheets and messaging groups. **LPF IntelliLearn** replaces those silos with a single, audited, role-isolated platform that:

- **Centralizes Academic Administration:** Manages users, parent–student linkages, custom Academic Levels/Groups, Subjects, Academic Years, Terms, and institute branding.
- **Streamlines Teaching & Assessment:** Organizes study resources in a `Subject → Topic → Subtopic → Files` hierarchy and unifies auto-marked **MCQ** assessments with manually graded **Essay/File** coursework.
- **Drives Data-Backed Learning:** Normalizes MCQ topic scores and graded coursework into all-time **Topic-Level Performance Analytics** (`Weak < 50%`, `Good 50%–74.9%`, `Very Good ≥ 75%`).
- **Provides Guardrailed AI Support:** Integrates a centralized **Student AI Learning Assistant** powered by Google Gemini with retrieval of authorized teacher materials, weak-topic context injection, Sinhala–English mixed-language understanding, and automatic lockouts during active MCQ assessments.
- **Digitizes Attendance & Reporting:** Replaces commercial RFID hardware with an in-app **Student Digital ID QR & Webcam Scanner**, delivers real-time cross-portal **Notifications**, and generates standardized **Official Term Academic Report PDFs**.

---

## 2. Role-Based Portals & Core Capabilities

| Portal | Route Prefix | Primary Capabilities |
| :--- | :--- | :--- |
| **Administrator** | `/admin` | User & role lifecycle, parent–student linking, Academic Levels/Groups, Subjects, Academic Years & Terms, institute branding, QR attendance oversight, announcements, audit logs |
| **Teacher** | `/teacher` | Scoped subjects & cohorts, structured learning material uploads (`≤ 50 MB/file`, up to `20 files/batch`), MCQ & Essay/File assignment authoring, manual grading & feedback, physical term exam marks, cohort topic analytics & attendance |
| **Student** | `/student` | Personalized home dashboard, read-only past academic year archive switcher, subject materials download, online MCQ & coursework submissions, topic analytics, Digital ID QR & attendance summary, official Term Report PDFs, AI Learning Assistant |
| **Parent** | `/parent` | Strictly linked-child dashboard, enrolled subjects, assignment marks & teacher feedback, physical term exam marks, term attendance summaries, released Term Academic Report PDFs, notifications |

---

## 3. Technology Stack

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Monorepo & Runtime** | Node.js `>= 20.9.0` (CI runs Node 22), TypeScript `5.7`, npm Workspaces (`@lpf/web`, `@lpf/api`, `@lpf/shared`) |
| **Frontend (`@lpf/web`)** | Next.js `15.1` (App Router + Turbopack + Edge Middleware), React `19`, Tailwind CSS `3.4`, Lucide React, `qrcode` (Digital ID generation), `jsqr` (Webcam QR scanner) |
| **Backend (`@lpf/api`)** | Express.js `4.21` (Modular Monolith — 14 vertical domain modules), Zod `4` (request validation), `pg` (PostgreSQL pool & transactions), Nodemailer (6-digit OTP email delivery) |
| **Security & Auth** | `@node-rs/argon2` (Argon2id), `@node-rs/bcrypt` (legacy hash verification & auto-rehash), `jsonwebtoken` (JWT), Edge JWT verification (`HttpOnly` cookies), OWASP security headers & CSRF origin guard |
| **Database, Cache & Storage** | PostgreSQL `16` (canonical schema + SQL migrations + backup/restore), Redis `7` (`ioredis` TCP + Upstash REST adapter for distributed sessions, caching & Lua atomic rate limiting), Pluggable Object Storage (`local`, `supabase`, `s3`) |
| **AI Integration** | Google Gemini API (`gemini-3.5-flash` with resilient multi-model fallback cascade & server-side RAG context assembly) |
| **Quality, Testing & CI/CD** | Node Test Runner (`tsx --test`), Supertest, Playwright E2E, ESLint `10` + `typescript-eslint`, GitHub Actions CI (lint, unit/security/PG integration tests, `npm audit`, typecheck, build, Playwright E2E) |
| **Deployment & Infra** | Docker multi-stage builds, Docker Compose (`docker-compose.prod.yml`), Nginx `1.27` (`least_conn` reverse proxy & load balancer) |

---

## 4. System Architecture

LPF IntelliLearn follows a **Modular Monolith** backend architecture paired with a **Hexagonal (Ports & Adapters)** infrastructure boundary so the exact same codebase scales seamlessly from single-node local development to a horizontally scaled multi-replica production cluster.

### High-Level Production Topology

```mermaid
flowchart LR
    Client["Browsers (Admin / Teacher / Student / Parent)"] -->|"HTTP/HTTPS"| Nginx["Nginx 1.27 Reverse Proxy (least_conn)"]

    Nginx -->|"/* (SSR & Edge Auth)"| Web["Next.js 15 Web Cluster (2x Replicas)"]
    Nginx -->|"/api/v1/* & /uploads/*"| Api["Express TypeScript API Cluster (3x Replicas)"]

    Web -->|"Internal Proxy"| Nginx
    Api -->|"Parameterized SQL / Transactions"| PG[("PostgreSQL 16 (Primary DB)")]
    Api -->|"Sessions, TTL Cache & Atomic Lua Rate Limits"| Redis[("Redis 7 (Shared Store)")]
    Api -->|"Authorized Streams (materials / coursework)"| Storage[("Object Storage (Local / Supabase / S3)")]
    Api -->|"Server-Side Scoped Context"| Gemini["Google Gemini API"]
    Api -->|"Password Reset 6-Digit OTP"| SMTP["SMTP Mail Service"]
```

### Layered Vertical-Slice Module Architecture (`@lpf/api`)

Every one of the **14 domain modules** under `apps/api/src/modules/` enforces strict separation of concerns (`architecture-boundaries.test.ts` verifies module boundaries automatically):

```mermaid
flowchart LR
    Req["HTTP Request"] --> MW["Global Middleware (Security Headers, CORS, Rate Limit, CSRF)"]
    MW --> Route["Module Router (requireAuth, requireRole, validateRequest)"]
    Route --> Ctrl["Controller (extends BaseController)"]
    Ctrl --> Svc["Service (Business Rules, Transactions, Scope Checks)"]
    Svc --> Repo["Repository (Parameterized pg Queries)"]
    Repo --> DB[("PostgreSQL")]
```

### Architectural Patterns Applied

- **Shared Domain Contracts (`@lpf/shared`):** Single source of truth for DTOs, role enums, Cambridge academic stage rules, grading scales, and diagnostic performance tier classifications (`Weak`, `Good`, `Very Good`) shared across backend and frontend.
- **Ports & Adapters (`core/ports.ts`):** Infrastructure concerns are decoupled behind interfaces:
  - `CacheStorePort` (`memory` L1 cache for dev, `redis` / `redis-rest` L2 distributed store for multi-replica prod).
  - `RateLimitStorePort` (bounded in-memory window vs. atomic Redis Lua `INCR`/`PEXPIRE`).
  - `StorageAdapter` (`local` filesystem fallback vs. `supabase` / `s3` cloud object storage).
- **ACID Integrity:** Multi-step state mutations (assignment submissions, grading updates, AI chat message persistence, user/academic setup) execute inside `withTransaction()` helpers with compound PostgreSQL indexes for high-concurrency reads.
- **Stateless Horizontal Scaling:** API replicas keep zero sticky session state—session revocation, branding/term caches, and rate-limit counters synchronize through Redis, with graceful `SIGTERM`/`SIGINT` connection draining.

---

## 5. Security Architecture (OWASP-Aligned Defense-in-Depth)

Security is enforced across every layer—edge, transport, API middleware, domain service, file storage, AI adapter, and database:

| Security Domain | Implementation Details |
| :--- | :--- |
| **Password Hashing** | Native Rust **Argon2id** (`@node-rs/argon2`, OWASP baseline: `19 MiB` memory cost, time cost `2`, non-blocking worker threads). Legacy Bcrypt hashes are verified via `@node-rs/bcrypt` and transparently flagged for seamless Argon2id rehash on login. |
| **Session & Token Security** | Signed **JWT** tokens delivered via `HttpOnly` cookies (`lpf_auth_token`) with SHA-256 hashed server-side session tracking, bounded `60s` distributed L1/L2 revocation cache, and immediate session invalidation on logout, password reset, or account deactivation. |
| **Edge + Server RBAC & BOLA/IDOR Defense** | Next.js Edge Middleware (`apps/web/middleware.ts`) cryptographically verifies JWT roles before serving `/admin`, `/teacher`, `/student`, or `/parent` routes. Backend enforces `requireAuth`, `requireRole`, `teacherContext`, `studentContext`, and parent–child ownership queries on every record operation. |
| **Protected File Access (`/uploads`)** | `uploadsAuthGuard` blocks path traversal (`..`, `\`, null bytes), verifies authenticated sessions, executes DB-level ownership checks (`canAccessMaterial` / `canAccessCoursework`), enforces `Content-Security-Policy: default-src 'none'; sandbox`, and serves attachments with `Content-Disposition: attachment`. |
| **HTTP Security Headers & CSRF** | Baseline OWASP headers on all responses (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`) + strict origin-allowlisted CORS + `Sec-Fetch-Site` & `Origin` verification blocking cross-site cookie mutations. |
| **Campus-NAT-Safe Rate Limiting** | Dual-tier distributed rate limiting protecting authentication and APIs without penalizing shared school/campus Wi-Fi NAT IPs (`LOGIN_ACCOUNT_MAX_ATTEMPTS`, `LOGIN_IP_MAX_ATTEMPTS`, `API_RATE_LIMIT_USER_MAX`, `API_RATE_LIMIT_ANON_IP_MAX`). |
| **Input Validation & SQLi Prevention** | Strict **Zod** schema validation (`validateRequest`), strict JSON body caps (`1 MB` default, `50 MB` restricted strictly to upload endpoints), and 100% parameterized `pg` queries. |
| **AI Security & Exam Integrity** | `GEMINI_API_KEY` remains strictly backend-only. Authorized backend services assemble only the authenticated student's scoped performance and enrolled subject materials before invoking the LLM (no direct DB access for AI), with prompt-injection defenses and automatic AI lockout during active MCQ attempts. |
| **Error Hygiene, Audit & Recovery** | Centralized `AppError` hierarchy & `errorHandler` prevent credential/stack leakage; every request carries a correlation `X-Request-Id`; administrative/security actions are persisted to audit logs; CLI scripts provide database backup & recovery (`db:backup`, `db:restore`). |

---

## 6. Team Scope & User Stories (`US-001` – `US-099`)

All **99 functional and non-functional user stories** (see also [USER_STORIES.md](./USER_STORIES.md)) are divided across four distinct ownership scopes aligned with our repository branches and domain modules.

> **Approved Scope Note (`US-075`):** All commercial RFID hardware/webhook requirements are formally replaced by the in-app **Student Digital ID QR & Webcam Scanner** implementation.

### Group Members

| Index No. | Name | Role / Member Slot |
| :--- | :--- | :--- |
| `244166M` | **Rakas M R M** | Member 4 — AI Learning Assistant, QR Attendance & Notifications |
| `244227A` | **Wijerathne D.G.S.N** | Member 1 — Core Auth, Security, User & Academic Administration |
| `244074V` | **N Harishan** | Member 2 — Learning Content, Student Dashboard & Assignments |
| `244210P` | **Geethika Udeshi** | Member 3 — Performance Analytics, Term Exam Marks, Parent Portal & Reports |

### Member Ownership Matrix

| Member | Index No. & Name | Branch / Ownership Area | Backend Modules & Key Portals | User Story Scope | Story Count |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Member 1** | `244227A` — **Wijerathne D.G.S.N** | Core Auth, Security, User & Academic Administration (`feature/member1-core-auth-admin`) | `auth`, `users`, `academics`, `institute`, `dashboard`, Edge/API Security Middleware, Audit & Backup/Restore (`/auth`, `/admin`) | `US-001` – `US-021`, `US-095` – `US-099` | **26** |
| **Member 2** | `244074V` — **N Harishan** | Learning Content, Student Dashboard & Assignments (`feature/member2-learning-content-assignments`) | `teacher-materials`, `teacher-assignments`, `student-assignments`, `StorageService`, `uploadsAuthGuard` (`/teacher`, `/student`) | `US-022` – `US-052` | **31** |
| **Member 3** | `244210P` — **Geethika Udeshi** | Performance Analytics, Term Exam Marks, Parent Portal & Reports | `student-analytics`, `teacher-marks`, `parent`, `pdfReport.service` (`/teacher`, `/student`, `/parent`) | `US-053` – `US-061`, `US-079` – `US-090` | **21** |
| **Member 4** | `244166M` — **Rakas M R M** | AI Learning Assistant, QR Attendance & Notifications (`feature/member4-ai-attendance-notifications`) | `ai`, `gemini.service`, `attendance`, `notifications`, QR Scanner & Digital ID (`/student`, `/teacher`, `/parent`, `/admin`) | `US-062` – `US-078`, `US-091` – `US-094` | **21** |

---

<details>
<summary><strong>Member 1 — Wijerathne D.G.S.N (244227A) · Core Auth, Security, User & Academic Administration (26 User Stories: US-001–US-021, US-095–US-099)</strong></summary>

#### 1. Authentication and Access Control (`US-001` – `US-007`)
- **US-001:** As a User, I want to log in securely to my role-specific portal so that I can access LPF IntelliLearn according to my permissions.
- **US-002:** As a User, I want to log out securely so that my authenticated session is terminated and my account remains protected.
- **US-003:** As a User, I want to recover a forgotten password through the system's secure password-recovery process so that I can regain access to my account.
- **US-004:** As the System, I want to hash user passwords securely and protect sessions and tokens so that credentials and authenticated sessions remain protected.
- **US-005:** As the System, I want to enforce server-side role-based authorization and record-ownership checks so that users can access only the data and operations they are permitted to use.
- **US-006:** As the System, I want to validate user input and use parameterized database queries so that invalid input and database-injection attacks are prevented.
- **US-007:** As the System, I want to handle errors securely so that error responses do not expose credentials, secrets, or confidential academic information.

#### 2. User Account and Parent–Student Management (`US-008` – `US-013`)
- **US-008:** As an Administrator, I want to create Student, Teacher, Parent, and permitted Administrator accounts so that authorized users can access LPF IntelliLearn.
- **US-009:** As an Administrator, I want to view and update user account details so that academy user records remain accurate.
- **US-010:** As an Administrator, I want to assign appropriate user roles so that each account receives the correct access permissions.
- **US-011:** As an Administrator, I want to activate or deactivate user accounts so that account access reflects the user's current authorization.
- **US-012:** As an Administrator, I want to link a Parent account to one or more Students so that parents can access their linked children's academic information.
- **US-013:** As an Administrator, I want to correct or remove incorrect Parent–Student links so that child-access permissions remain accurate.

#### 3. Academic Structure and Institute Management (`US-014` – `US-021`)
- **US-014:** As an Administrator, I want to create and edit the academy's custom Academic Level/Group names so that LPF IntelliLearn reflects the academy's actual academic structure.
- **US-015:** As an Administrator, I want to assign Students to their appropriate Academic Level/Group so that their academic records are associated with the correct group.
- **US-016:** As an Administrator, I want to create and update Subjects so that the academy's subject structure remains accurate.
- **US-017:** As an Administrator, I want to enroll Students in appropriate Subjects so that students can access their enrolled subjects and relevant academic content.
- **US-018:** As an Administrator, I want to assign Teachers to Subjects and Academic Levels/Groups so that teachers access only their assigned academic areas.
- **US-019:** As an Administrator, I want to create Academic Years and set the active Academic Year so that academic records are organized by academic period.
- **US-020:** As an Administrator, I want to create and configure Terms with names, start dates, and end dates so that academic records can be managed according to the correct term.
- **US-021:** As an Administrator, I want to manage the institute name, logo, address, telephone, email, and approved branding details so that academy information is accurate throughout the system and its generated reports.

#### 16. Security, Audit Logging, Backup, and Recovery (`US-095` – `US-099`)
- **US-095:** As the System, I want to maintain audit logs of relevant security-sensitive and administrative activities so that important actions can be traced.
- **US-096:** As the System, I want to maintain secure backups of important application data so that academic records can be protected against data loss.
- **US-097:** As an authorized system operator, I want to recover application data from secure backups when required so that the system can be restored after data loss or failure.
- **US-098:** As the System, I want to enforce secure file access and scan uploaded files for malware where available so that file-related security risks are reduced.
- **US-099:** As the System, I want to keep API keys and other integration secrets on the backend so that sensitive credentials are never exposed to frontend users.

</details>

<details>
<summary><strong>Member 2 — N Harishan (244074V) · Learning Content, Student Dashboard & Assignments (31 User Stories: US-022–US-052)</strong></summary>

#### 4. Student Dashboard and Learning Materials (`US-022` – `US-026`)
- **US-022:** As a Student, I want to view a personalized dashboard containing my subjects, learning materials, assignments, results, performance, attendance, reports, notifications, and AI Learning Assistant so that I can access my academic activities from one place.
- **US-023:** As a Student, I want to view my profile and assigned Academic Level/Group so that I can verify my personal and academic information.
- **US-024:** As a Student, I want to view only my enrolled Subjects and own academic records so that unrelated student information remains private.
- **US-025:** As a Student, I want to browse learning materials through the Subject → Topic → Subtopic → Files structure so that I can find relevant study resources.
- **US-026:** As a Student, I want to open and download authorized learning materials in approved file formats so that I can study the resources provided by my teachers.

#### 5. Teacher Portal and Learning Material Management (`US-027` – `US-033`)
- **US-027:** As a Teacher, I want to view only my assigned Subjects, Academic Levels/Groups, and relevant Students so that I can manage my assigned academic responsibilities.
- **US-028:** As a Teacher, I want to upload learning materials with a Subject, Topic, at least one Subtopic, and one or more files so that learning resources are organized for students.
- **US-029:** As a Teacher, I want to upload approved academic files with a maximum size of 50 MB per file and up to 20 files per upload batch so that I can share learning resources within the system's upload limits.
- **US-030:** As a Teacher, I want to enter Topic and Subtopic names as normal text so that the backend can create their identifiers and relationships automatically.
- **US-031:** As a Teacher, I want to view and update learning-material metadata and remove permitted materials so that the resources remain accurate and relevant.
- **US-032:** As the System, I want to validate uploaded file types and sizes and enforce authorized file access so that stored learning materials and student submissions remain protected.
- **US-033:** As the System, I want to store learning materials and student submissions in controlled storage with access metadata so that only authorized users can access the files.

#### 6. Assignment Creation and Publication (`US-034` – `US-038`)
- **US-034:** As a Teacher, I want to create an assignment for an assigned Subject and Academic Level/Group and select MCQ or Essay/File Submission as its type so that both assignment types are managed through one Assignments module.
- **US-035:** As a Teacher, I want to enter an assignment title, instructions, deadline, and permitted resources so that students receive the information needed to complete their work.
- **US-036:** As a Teacher, I want to publish assignments to the relevant Students in my assigned Subject and Academic Level/Group so that the intended students can access their coursework.
- **US-037:** As a Teacher, I want to create MCQ questions directly inside an assignment with a question, four options, one correct answer, and a Topic so that the assignment can be marked automatically and contribute to topic-performance calculations.
- **US-038:** As a Teacher, I want to edit or remove MCQ questions before publishing an assignment so that I can finalize its questions accurately.

#### 7. Student Assignment Submission and MCQ Marking (`US-039` – `US-044`)
- **US-039:** As a Student, I want to view assignments published for my enrolled Subjects so that I can identify the coursework relevant to me.
- **US-040:** As a Student, I want to answer and submit four-option MCQ assignments online so that my answers can be evaluated automatically.
- **US-041:** As the System, I want to compare each submitted MCQ answer with the teacher-defined correct answer and calculate the total questions, correct answers, incorrect answers, score, percentage, and topic-specific results so that MCQ assignments are marked automatically.
- **US-042:** As a Student, I want to view my MCQ score, percentage, correct and incorrect answers, and topic results so that I can understand my performance.
- **US-043:** As a Teacher, I want to view Students who completed an MCQ assignment, their scores, answer results, topic-level performance, and individual results so that I can review assignment outcomes.
- **US-044:** As a Teacher, I want to view group-level MCQ results for my assigned Academic Level/Groups so that I can identify topics requiring further revision.

#### 8. Essay/File Submission and Manual Marking (`US-045` – `US-052`)
- **US-045:** As a Teacher, I want to create an Essay/File Submission assignment with its Subject, Academic Level/Group, Topic, title, instructions, deadline, maximum mark, and optional resources so that students can submit work for manual evaluation.
- **US-046:** As a Student, I want to upload my completed work for an Essay/File Submission assignment before its deadline so that my teacher can evaluate it.
- **US-047:** As a Teacher, I want to view student submissions and their submission date and time so that I can monitor and evaluate submitted work.
- **US-048:** As a Teacher, I want to open or download a student's submitted work so that I can review it before assigning marks.
- **US-049:** As a Teacher, I want to enter an awarded mark and feedback for a submission so that the student receives manual academic evaluation.
- **US-050:** As a Teacher, I want to update marks and feedback where permitted so that corrections to a student's evaluation can be recorded.
- **US-051:** As the System, I want to calculate an essay/file assignment percentage using `(Awarded Mark ÷ Maximum Mark) × 100` and store the result as evidence for the assignment's Topic so that manual marking contributes to topic-performance analytics.
- **US-052:** As a Student, I want to view my awarded marks, percentage, teacher feedback, and topic result after grading so that I can understand my evaluation.

</details>

<details>
<summary><strong>Member 3 — Geethika Udeshi (244210P) · Performance Analytics, Term Exam Marks, Parent Portal & Term Reports (21 User Stories: US-053–US-061, US-079–US-090)</strong></summary>

#### 9. Topic-Level Performance Analytics (`US-053` – `US-059`)
- **US-053:** As the System, I want to calculate MCQ topic percentages from questions associated with each Topic so that performance reflects the student's results in that topic.
- **US-054:** As the System, I want to normalize completed MCQ topic results and essay/file assignment results to percentages so that both result types can contribute consistently to topic-performance analytics.
- **US-055:** As the System, I want to calculate each Topic's overall performance by averaging all completed per-assignment/topic percentages for that Topic across all time so that the student's topic-performance summary reflects all available assignment evidence.
- **US-056:** As the System, I want to classify topic performance as Weak below 50%, Good from 50% to below 75%, and Very Good at 75% or above so that academic performance is categorized consistently.
- **US-057:** As a Student, I want to view my topic-performance percentages and Weak, Good, or Very Good classifications across my enrolled Subjects so that I can identify academic strengths and areas requiring revision.
- **US-058:** As a Teacher, I want to view individual Student topic-performance percentages and classifications for my assigned Subjects so that I can monitor student progress.
- **US-059:** As a Teacher, I want to view Academic Level/Group topic-performance summaries for my assigned Subjects so that I can identify areas requiring group revision.

#### 10. Physical Term Examination Marks (`US-060` – `US-061`)
- **US-060:** As a Teacher, I want to select an Academic Year, Term, Academic Level/Group, Subject, and Student when entering physical term examination marks so that marks are recorded against the correct academic records.
- **US-061:** As a Teacher, I want to enter and, where permitted, update marks from physical term examinations conducted outside LPF IntelliLearn so that the results can be included in official Term Academic Reports.

#### 13. Parent Portal (`US-079` – `US-085`)
- **US-079:** As a Parent, I want to access a dedicated Parent Portal dashboard showing information for my linked child or children so that I can monitor their academic progress.
- **US-080:** As a Parent, I want to view my linked child's enrolled Subjects so that I can understand their academic enrollment.
- **US-081:** As a Parent, I want to view my linked child's assignment status, marks, and teacher feedback so that I can monitor coursework and academic evaluation.
- **US-082:** As a Parent, I want to view my linked child's physical term examination marks and released academic information so that I can monitor formal examination performance.
- **US-083:** As a Parent, I want to view attendance summaries for my linked child or children so that I can monitor their academy attendance.
- **US-084:** As a Parent, I want to access released Term Academic Reports for my linked child or children and download them where academy policy permits so that I can review official academic progress.
- **US-085:** As a Parent, I want to access only children linked to my account so that unrelated students' academic information remains private.

#### 14. Term Academic Reports (`US-086` – `US-090`)
- **US-086:** As a Student, I want to select an Academic Year and Term and download my official Term Academic Report PDF so that I can review my formal academic results.
- **US-087:** As the System, I want to generate a standardized Term Academic Report PDF containing institute details, student details, Academic Level/Group, enrolled Subjects, physical term examination marks, assignment marks for the selected Term, and term attendance so that official academic information is presented consistently.
- **US-088:** As the System, I want to exclude AI activity and detailed MCQ topic analytics from the official Term Academic Report so that it contains only the specified official academic information.
- **US-089:** As a Parent, I want to view released Term Academic Reports for my linked children so that I can review their official term results.
- **US-090:** As the System, I want to restrict Term Academic Report access to authorized users for the correct student so that confidential academic records cannot be accessed by unrelated users.

</details>

<details>
<summary><strong>Member 4 — Rakas M R M (244166M) · Student AI Learning Assistant, QR Attendance & Notifications (21 User Stories: US-062–US-078, US-091–US-094)</strong></summary>

#### 11. Student AI Learning Assistant (`US-062` – `US-074`)
- **US-062:** As a Student, I want to access one AI Learning Assistant from my Student Home Dashboard across my enrolled Subjects so that I can receive centralized academic support.
- **US-063:** As a Student, I want to ask the AI Learning Assistant academic questions and request explanations, simpler explanations, examples, summaries, and practice questions so that I can improve my understanding of academic topics.
- **US-064:** As a Student, I want to ask the AI Learning Assistant questions about my authorized academic performance so that I can identify weak topics and prioritize revision.
- **US-065:** As a Student, I want to ask the AI Learning Assistant to explain mistakes after completing an assessment so that I can learn from incorrect answers.
- **US-066:** As a Student, I want the AI Learning Assistant to understand common spelling mistakes, shorthand, Sinhala-English mixed messages, and follow-up questions so that I can communicate naturally.
- **US-067:** As a Student, I want the AI Learning Assistant to ask for clarification when my request is genuinely unclear so that its responses are relevant to my question.
- **US-068:** As the System, I want to preserve AI chat history and conversation context so that students can ask follow-up questions about earlier messages.
- **US-069:** As a Student, I want AI-generated practice questions to remain within the chat and not affect official assignments, marks, or performance analytics so that practice remains separate from formal assessment.
- **US-070:** As the System, I want the AI Learning Assistant to be hidden and unavailable while a Student is actively answering an MCQ assignment so that assessment integrity is maintained.
- **US-071:** As the System, I want authorized backend functions to retrieve only the authenticated Student's relevant academic information before calling the LLM service so that the AI cannot access the database directly or receive unrestricted student data.
- **US-072:** As the System, I want to retrieve authorized teacher learning materials by Subject, Topic, and Subtopic when appropriate so that the AI Learning Assistant can use relevant learning resources in its explanations.
- **US-073:** As the System, I want the AI Learning Assistant to provide a general educational explanation when relevant teacher learning materials are unavailable so that students can still receive academic support.
- **US-074:** As the System, I want to protect AI provider credentials and enforce backend-level model configuration, rate limits, usage controls, and prompt-injection defenses so that AI services remain secure without an Administrator AI configuration page.

#### 12. Attendance and QR Scanner Integration — Replaces RFID (`US-075` – `US-078`)
- **US-075 (Fulfilled via QR Scanner):** As the System, I want to capture and store attendance records via Student Digital ID QR Code scanning (replacing commercial RFID hardware/webhooks) so that academy attendance is recorded and displayed in LPF IntelliLearn.
- **US-076:** As a Student, I want to view my present days, absent days, total attendance days, attendance percentage, and term attendance summary so that I can monitor my attendance.
- **US-077:** As a Teacher, I want to view authorized student attendance information and term attendance summaries for my assigned Academic Levels/Groups so that I can monitor attendance in my academic groups.
- **US-078:** As an Administrator, I want to view authorized student attendance data and attendance reports across the academy so that attendance can be supervised centrally.

#### 15. Notifications (`US-091` – `US-094`)
- **US-091:** As a Student, I want to receive relevant notifications about new assignments, academic results, attendance information, released term reports, and academy announcements so that I can stay informed of important academic events.
- **US-092:** As a Teacher, I want to receive notifications about new assignment submissions, completed MCQ assignments, important student-performance information, and relevant academic events so that I can respond to student activity.
- **US-093:** As a Parent, I want to receive notifications about attendance, assignment information, academic results, released term reports, and academy announcements concerning my linked children so that I can stay informed of their academic progress.
- **US-094:** As an Administrator, I want to manage relevant academy and system notifications for Students, Teachers, and Parents so that stakeholders receive appropriate academic and institutional updates.

</details>

---

## 7. Monorepo Workspace Layout

```text
lpf-intellilearn-monorepo/
├── .github/workflows/ci.yml       # Automated CI: lint, unit/security/PG tests, audit, build, Playwright E2E
├── apps/
│   ├── api/                       # Express + TypeScript Modular Monolith (@lpf/api)
│   │   └── src/
│   │       ├── core/              # AppError hierarchy, BaseController, Ports, DI composition, studentContext
│   │       ├── db/                # PostgreSQL pool, withTransaction(), schema.sql, migrations, seeds, backup/restore
│   │       ├── lib/               # Argon2id/Bcrypt hashing, L1/L2 cache, cookies, IDs, teacher suitability
│   │       ├── middleware/        # requireAuth, requireRole, rateLimit, uploadsAuthGuard, validate, errorHandler
│   │       ├── modules/           # 14 vertical domain modules:
│   │       │                      #   academics, ai, attendance, auth, dashboard, institute, notifications,
│   │       │                      #   parent, student-analytics, student-assignments, teacher-assignments,
│   │       │                      #   teacher-marks, teacher-materials, users
│   │       ├── services/          # StorageService (local/supabase/s3), Gemini AI, Mail (OTP), PDF Reports
│   │       └── __tests__/         # Unit, security, architecture-boundary & PostgreSQL integration tests
│   └── web/                       # Next.js 15 App Router + React 19 + Tailwind CSS (@lpf/web)
│       ├── middleware.ts          # Edge JWT role verification & portal route isolation
│       ├── app/                   # Role portals: (admin), (teacher), (student), (parent), (auth), api
│       └── __tests__/             # Frontend contract, edge-auth & layout security tests
├── packages/
│   └── shared/                    # Shared TypeScript contracts, Cambridge stage rules & diagnostic tiers (@lpf/shared)
├── deploy/nginx.conf              # Production Nginx least_conn reverse proxy & load balancer
├── e2e/                           # Playwright end-to-end portal test suite
├── scripts/                       # Load testing & operational scripts
├── docker-compose.prod.yml        # Multi-replica production deployment stack (Nginx + Web + API + Redis)
└── USER_STORIES.md                # Full reference specification (US-001 to US-099)
```

---

## 8. Local Development & Setup

### Prerequisites

- **Node.js** `>= 20.9.0` (Node `22` recommended)
- **PostgreSQL** `16+` (local instance or cloud PostgreSQL such as Supabase)
- *(Optional)* **Redis** `7+` for distributed session/cache/rate-limit testing

### Environment Configuration

Copy `.env.example` to `.env` at the repository root and configure the required variables:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` *(or `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)* | Yes | PostgreSQL connection string / credentials (`DB_SSL_REJECT_UNAUTHORIZED=true` supported for cloud TLS) |
| `JWT_SECRET` | Yes | Cryptographically strong secret (`≥ 32` characters) for signing auth tokens |
| `GEMINI_API_KEY` | Yes (AI) | Server-side Google Gemini API key (`GEMINI_MODEL` defaults to `gemini-3.5-flash`) |
| `CORS_ORIGIN` | Prod | Allowed frontend origin (defaults include `http://localhost:3000` in dev) |
| `CACHE_PROVIDER` / `REDIS_URL` | Optional | `memory` (default), `redis` (TCP), or `redis-rest` (Upstash) |
| `STORAGE_PROVIDER` | Optional | `local` (default), `supabase`, or `s3` |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | Optional | Gmail/SMTP credentials for 6-digit password-recovery OTP emails |

### Quick Start Commands

```bash
# 1. Install workspace dependencies & build shared contracts
npm install
npm --workspace @lpf/shared run build

# 2. Run database migrations (and optionally seed sample data)
npm run db:migrate
# npm run db:seed:large   # Optional: 5 classes, 5 teachers, 50 students & high-density data
# npm run db:fresh        # Optional: reset to clean state with master admin only

# 3. Start API (http://localhost:4000/api/v1) and Web (http://localhost:3000) concurrently
npm run dev
```

### Database Backup & Recovery

```bash
npm run db:backup     # Create a secure snapshot of application data
npm run db:restore    # Restore application data from a backup snapshot
```

---

## 9. Verification, Testing & CI/CD

Every push and pull request targeting `main`, `master`, or `develop` runs the full [GitHub Actions CI pipeline](./.github/workflows/ci.yml) against an ephemeral PostgreSQL 16 service:

```bash
npm run lint           # ESLint static analysis across API, Web, Shared, E2E & scripts
npm test               # Unit, security, architecture-boundary & PostgreSQL integration tests
npm run test:coverage  # Code coverage report via Node experimental test coverage
npm run typecheck      # Strict TypeScript checking across all workspaces
npm run build          # Production builds for @lpf/shared, @lpf/api & @lpf/web
npm run test:e2e       # Playwright end-to-end browser verification across portals
npm run test:load      # High-concurrency API load test script
```

---

## 10. Production Multi-Replica Deployment

For production environments, [docker-compose.prod.yml](./docker-compose.prod.yml) deploys a load-balanced, horizontally scalable stack:

- **Nginx (`1.27-alpine`):** Reverse proxy with `least_conn` upstream balancing and `55 MB` upload body support.
- **API Cluster (`3x` stateless replicas):** Backed by shared Redis (`allkeys-lru`) and cloud PostgreSQL / object storage.
- **Web Cluster (`2x` Next.js replicas):** Serving SSR and Edge-protected role portals.

```bash
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

---

## 11. Formal Specifications, Diagrams & API Contract

- **[USER_STORIES.md](./USER_STORIES.md):** Complete functional user stories (`US-001`–`US-108`) including Cambridge grading, promotions, archives, and explicit acceptance/error baselines.
- **[docs/SYSTEM_SPECIFICATION.md](./docs/SYSTEM_SPECIFICATION.md):** Authoritative business rules, `Asia/Colombo` (`UTC+05:30`) timezone standard, single-rounding formulas, closed file allowlists, notification/audit matrices, and NFR targets.
- **[docs/WORKFLOW_DIAGRAMS.md](./docs/WORKFLOW_DIAGRAMS.md):** Mermaid state and sequence diagrams for Assignments + MCQ AI Lockout, Term Report Release, QR Attendance, and Auth/OTP/Session Revocation.
- **[docs/openapi.yaml](./docs/openapi.yaml):** OpenAPI 3.1 REST API contract.
