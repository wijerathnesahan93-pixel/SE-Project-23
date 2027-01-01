# LPF IntelliLearn – Complete User Stories & Specification Baseline (`US-001` to `US-108`)

> **Authoritative Companion Specifications:**
> - Formal Business Rules, Closed Allowlists, Notification/Audit Matrices & NFRs: [docs/SYSTEM_SPECIFICATION.md](docs/SYSTEM_SPECIFICATION.md)
> - Lifecycle & Workflow State Diagrams: [docs/WORKFLOW_DIAGRAMS.md](docs/WORKFLOW_DIAGRAMS.md)
> - REST API Contract: [docs/openapi.yaml](docs/openapi.yaml)
>
> **Canonical Academy Standards (Mandatory Across All Stories):**
> - **Timezone:** `Asia/Colombo` (`UTC+05:30`) for all attendance calendar dates, term windows, and assignment deadlines.
> - **Academic Naming:** Custom Academic Level/Group naming (never conventional `Grade 1/2` or `Class A/B` defaults).
> - **Unified Assignments:** Single Assignments module supporting `MCQ` and `ESSAY` (no separate Question Bank or online Exams module).
> - **Attendance Scope (`US-075`):** Commercial RFID hardware/webhooks are permanently retired and replaced by **QR Code Webcam Scanning & Student Digital ID QR**.

---

## 1. Authentication and Access Control
- **US-001:** As a User, I want to log in with email and password to my role-specific portal (`ADMIN`, `TEACHER`, `STUDENT`, `PARENT`) with brute-force lockout protection (`15 attempts / 15 min` per email+IP) so that I can access LPF IntelliLearn according to my permissions.
- **US-002:** As a User, I want to log out so that my active server-side session record is immediately revoked and my `HttpOnly` auth cookie is cleared.
- **US-003:** As a User, I want to recover a forgotten password via a 6-digit email OTP (valid for 15 minutes, locked after 5 failed attempts, requiring a new password of 8–128 characters) so that I can regain access securely; **otherwise**, expired, wrong, or locked codes are rejected with HTTP `400` and zero password changes.
- **US-004:** As the System, I want to hash user passwords with Argon2id (accepting 8–128 character passwords) and verify signed `HS256` session tokens against active revocable session records so that credentials and sessions remain protected.
- **US-005:** As the System, I want to enforce server-side role-based authorization (`RBAC`) and record-ownership checks (`ABAC`) on every protected endpoint so that unauthorized access fails closed with HTTP `401` (unauthenticated) or `403` (forbidden). Administrators may access Admin routes and read/preview Teacher and Student operational views for governance, while Parent routes remain restricted to `PARENT`.
- **US-006:** As the System, I want to validate all incoming request inputs against strict schemas and prevent SQL/script injection attacks so that malformed or malicious input is rejected with HTTP `400`.
- **US-007:** As the System, I want to return standardized JSON error responses (`{ success: false, error: { code, message } }`) without exposing stack traces, credentials, secrets, or cross-user academic data outside local development.

## 2. User Account and Parent–Student Management
- **US-008:** As an Administrator, I want to create Student, Teacher, Parent, and Administrator accounts with validated emails, roles, and initial passwords (`8–128` characters) so that authorized users can access LPF IntelliLearn; duplicate emails are rejected with HTTP `409 Conflict`.
- **US-009:** As an Administrator, I want to view and update user account details so that academy user records remain accurate; an Administrator cannot demote themselves or remove the last active Administrator (`403`/`409`).
- **US-010:** As an Administrator, I want to assign one of the four defined roles (`ADMIN`, `TEACHER`, `STUDENT`, `PARENT`) so that each account receives exact role permissions, immediately revoking active sessions when a user's role changes.
- **US-011:** As an Administrator, I want to activate or deactivate user accounts so that deactivated users immediately lose session access (`401`/`403`) while historical academic records remain preserved; self-deactivation or deactivating the last active Administrator is blocked (`403`/`409`).
- **US-012:** As an Administrator, I want to link a Parent account to one or more Students so that parents can access their linked children's academic information; self-linking or duplicate links are rejected.
- **US-013:** As an Administrator, I want to correct or remove incorrect Parent–Student links so that unlinked parents immediately lose access (`403`) to the removed student.

## 3. Academic Structure and Institute Management
- **US-014:** As an Administrator, I want to create and edit the academy's custom Academic Level/Group names (e.g., *IGCSE Foundation Cohort*, *Cambridge IGCSE Alpha*) so that LPF IntelliLearn reflects the academy's actual academic structure.
- **US-015:** As an Administrator, I want to assign Students to their Academic Level/Group for an Academic Year (at most one active group per student per year) so that academic records are accurately scoped.
- **US-016:** As an Administrator, I want to create and update Subjects (name, unique code, description, active status) so that the academy's subject structure remains accurate.
- **US-017:** As an Administrator, I want to enroll Students in cohort Subjects (including optional/elective subjects) so that students access only their enrolled subjects and materials.
- **US-018:** As an Administrator, I want to assign Teachers to specific Subjects and Academic Levels/Groups per Academic Year so that teachers access only their assigned academic cohorts.
- **US-019:** As an Administrator, I want to create Academic Years and set exactly one active Academic Year so that academic records are organized by period while prior years remain archived.
- **US-020:** As an Administrator, I want to create and configure Terms with names, start dates, and end dates (`end_date >= start_date`) so that academic records are scoped to the correct term.
- **US-021:** As an Administrator, I want to manage institute branding details (name, logo URL, primary color, address, telephone, hotline, email, website, motto, registration number, signatory name, and signatory title) so that academy branding is consistent across all portals and generated PDF reports.

## 4. Student Dashboard and Learning Materials
- **US-022:** As a Student, I want to view a personalized dashboard containing my enrolled subjects, learning materials, assignments, results, topic performance, attendance, released reports, notifications, and AI Learning Assistant; when no records exist yet, clear empty states are shown without error.
- **US-023:** As a Student, I want to view my profile, Student Digital ID QR badge, and assigned Academic Level/Group so that I can verify my personal and academic information.
- **US-024:** As a Student, I want to view only my enrolled Subjects and own academic records so that attempts to access other students' records are rejected with HTTP `403`/`404`.
- **US-025:** As a Student, I want to browse learning materials through the Subject → Topic → Subtopic → Files structure so that I can find study resources for my enrolled subjects.
- **US-026:** As a Student, I want to open and download authorized learning materials in approved file formats (see closed allowlist in `docs/SYSTEM_SPECIFICATION.md` §3) so that I can study teacher-provided resources.

## 5. Teacher Portal and Learning Material Management
- **US-027:** As a Teacher, I want to view only my assigned Subjects, Academic Levels/Groups, and enrolled Students so that requests for unassigned cohorts or subjects are rejected with HTTP `403`.
- **US-028:** As a Teacher, I want to upload learning materials with a Subject, Topic, at least one Subtopic, and one or more files so that learning resources are organized for students.
- **US-029:** As a Teacher, I want to upload approved academic files (`.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.xls`, `.xlsx`, `.txt`, `.csv`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.zip`, `.mp4`, `.mp3`) up to **50 MB per file** and **20 files per batch**; if any file fails validation or database persistence fails, the entire batch fails atomically and no orphaned files remain in storage.
- **US-030:** As a Teacher, I want to enter Topic and Subtopic names as trimmed plain text so that the system reuses existing case-trimmed matches or creates identifiers and relationships automatically.
- **US-031:** As a Teacher, I want to view, update, and delete learning materials belonging to my assigned Subjects/Groups; attempts to modify materials outside my assigned scope are rejected with HTTP `403`.
- **US-032:** As the System, I want to verify uploaded file extensions, sizes (`<= 50 MB`), batch limits (`<= 20`), and binary magic-byte signatures and enforce authorized object-level file downloads so that spoofed or unauthorized file access is rejected (`400`/`401`/`403`).
- **US-033:** As the System, I want to store learning materials and student submissions in controlled storage with database access metadata and sandboxed download headers (`Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`).

## 6. Assignment Creation and Publication
- **US-034:** As a Teacher, I want to create an assignment for an assigned Subject and Academic Level/Group and select `MCQ` or `ESSAY` as its type so that both types are managed through one unified Assignments module.
- **US-035:** As a Teacher, I want to enter an assignment title, instructions, deadline (evaluated in `Asia/Colombo`), maximum mark (`> 0`), and optional validated resource attachment (`questionPaperFile`).
- **US-036:** As a Teacher, I want to publish assignments to the relevant Students in my assigned Subject and Academic Level/Group so that enrolled students see them and receive an assignment notification.
- **US-037:** As a Teacher, I want to create MCQ questions directly inside an assignment with question text, four options (`A`, `B`, `C`, `D`), one correct answer, optional `allocated_marks` (`> 0`, default `1`), optional safe `imageUrl`, and a Topic tag so that the assignment auto-marks and feeds topic analytics.
- **US-038:** As a Teacher, I want to edit or remove MCQ questions before publishing an assignment; **otherwise**, once published and at least one student submission exists, destructive question replacement is blocked with HTTP `400` to preserve grading integrity.

## 7. Student Assignment Submission and MCQ Marking
- **US-039:** As a Student, I want to view published assignments for my enrolled Subjects and active Academic Group so that unpublished drafts and other cohorts' assignments remain hidden (`403`/`404`).
- **US-040:** As a Student, I want to answer and submit four-option MCQ assignments online before the deadline (strictly **1 submitted attempt** per student); submissions after the deadline are rejected with HTTP `400 DEADLINE_EXPIRED` and repeat submissions with `400 ALREADY_SUBMITTED`.
- **US-041:** As the System, I want to compare each submitted MCQ answer with the teacher-defined correct answer and calculate total questions, correct answers, incorrect answers, earned score, percentage `(earned / totalPossible) × 100`, and per-topic percentages automatically.
- **US-042:** As a Student, I want to view my MCQ score, percentage, correct/incorrect breakdown, and topic results after completing submission so that I can review my mistakes.
- **US-043:** As a Teacher, I want to view Students who completed an MCQ assignment, their scores, answer breakdown, topic-level performance, and individual results for my assigned cohorts.
- **US-044:** As a Teacher, I want to view group-level MCQ results (mean across completed submissions) for my assigned Academic Levels/Groups so that I can identify weak topics requiring revision.

## 8. Essay/File Submission and Manual Marking
- **US-045:** As a Teacher, I want to create an Essay/File Submission assignment with its Subject, Academic Level/Group, Topic, title, instructions, deadline, maximum mark (`> 0`), and optional attachment.
- **US-046:** As a Student, I want to upload my completed Essay/File work (approved formats: `.pdf`, `.doc`, `.docx`, `.txt`, `.png`, `.jpg`, `.jpeg`, `.zip`; max **50 MB**) before its deadline; submissions after the deadline are rejected with HTTP `400 DEADLINE_EXPIRED`, and resubmission is permitted only before the deadline and before teacher grading (preserving version history).
- **US-047:** As a Teacher, I want to view student submissions and their submission date/time for my assigned assignments.
- **US-048:** As a Teacher, I want to open or download authorized student coursework submissions for review.
- **US-049:** As a Teacher, I want to enter an awarded mark (`0 <= awardedMark <= maxMark`) and feedback for a submission; marks `< 0` or `> maxMark` are rejected with HTTP `400`.
- **US-050:** As a Teacher, I want to update essay marks and feedback while the corresponding Term Report is not `RELEASED`; **otherwise**, once the Term Report is `RELEASED` or locked, edits are rejected with HTTP `409 Conflict` and the UI displays a locked state.
- **US-051:** As the System, I want to calculate an essay/file assignment percentage using `(Awarded Mark ÷ Maximum Mark) × 100` (with `Maximum Mark > 0` enforced) and record it as evidence for the assignment's Topic.
- **US-052:** As a Student, I want to view my awarded marks, percentage, teacher feedback, and topic result after grading.

## 9. Topic-Level Performance Analytics
- **US-053:** As the System, I want to calculate MCQ topic percentages from questions associated with each Topic across completed MCQ submissions.
- **US-054:** As the System, I want to normalize completed MCQ topic results and graded Essay/File results to `0–100%` percentages using unrounded intermediate precision (rounding once strictly for display) so that both sources contribute accurately without double-rounding distortion.
- **US-055:** As the System, I want to calculate each Topic's overall performance by averaging all completed per-assignment/topic percentages for that Topic within the selected Academic Year (or across all completed evidence when viewing all-time analytics); topics with zero completed assessments are omitted rather than shown as `"Insufficient Data"` or artificial `0%`.
- **US-056:** As the System, I want to classify topic performance on exact unrounded half-open thresholds: **Weak** (`pct < 50`), **Good** (`50 <= pct < 75`), and **Very Good** (`pct >= 75`) with no `"Insufficient Data"` category.
- **US-057:** As a Student, I want to view my topic-performance percentages and `Weak`, `Good`, or `Very Good` classifications across my enrolled Subjects.
- **US-058:** As a Teacher, I want to view individual Student topic-performance percentages and classifications for my assigned Subjects and Groups.
- **US-059:** As a Teacher, I want to view Academic Level/Group topic-performance summaries and export diagnostic PDF/CSV reports for my assigned Subjects.

## 10. Physical Term Examination Marks
- **US-060:** As a Teacher, I want to select an Academic Year, Term, Academic Level/Group, Examination, Subject, and Student when entering physical term examination marks so that marks are recorded against the correct academic records.
- **US-061:** As a Teacher, I want to enter and update physical term examination marks (`0 <= awardedMark <= maxMark`) while the examination and Term Report are unlocked; **otherwise**, locked or released exam records reject updates with HTTP `409 Conflict`.

## 11. Student AI Learning Assistant
- **US-062:** As a Student, I want to access one AI Learning Assistant from my Student Home Dashboard across my enrolled Subjects.
- **US-063:** As a Student, I want to ask academic questions (up to 4,000 characters per prompt) and request explanations, simpler explanations, examples, summaries, and practice questions.
- **US-064:** As a Student, I want to ask the AI Learning Assistant about my authorized academic performance so that I can identify weak topics and prioritize revision.
- **US-065:** As a Student, I want to ask the AI Learning Assistant to explain mistakes after completing an assessment so that I can learn from incorrect answers.
- **US-066:** As a Student, I want the AI Learning Assistant to handle common spelling mistakes, shorthand, Sinhala-English (Singlish) mixed messages, and follow-up questions (verified against the golden prompt benchmark in `docs/SYSTEM_SPECIFICATION.md` §6).
- **US-067:** As a Student, I want the AI Learning Assistant to ask a concise clarifying question when my prompt lacks subject/topic context or is genuinely ambiguous.
- **US-068:** As the System, I want to preserve AI chat threads and conversation history per student so that students can ask follow-up questions across sessions.
- **US-069:** As a Student, I want AI-generated practice questions to remain strictly within chat and never alter official assignments, marks, or performance analytics.
- **US-070:** As the System, I want the AI Learning Assistant to be hidden in the UI and blocked server-side (`403 AI_SUSPENDED_DURING_EXAM`) whenever a Student has an active `IN_PROGRESS` MCQ attempt (starting when the student opens an unsubmitted, unexpired MCQ and lifting automatically once submitted or once the assignment deadline expires).
- **US-071:** As the System, I want authorized backend functions to retrieve only the authenticated Student's relevant academic context before calling the LLM provider so that the AI never receives direct database access or cross-student records.
- **US-072:** As the System, I want to include authorized teacher learning material metadata (Subject → Topic → Subtopic) for the student's active conversation subject or enrolled subjects when building tutoring context.
- **US-073:** As the System, I want the AI Learning Assistant to provide a general educational explanation when no teacher learning materials exist for the topic; **otherwise**, if the external LLM provider times out or is unavailable (`> 22s` cascade budget), return a clear retryable error message without exposing provider secrets or raw stack traces.
- **US-074:** As the System, I want to keep AI provider credentials and model fallback configuration server-side, enforce a student rate limit (`20 requests/min`), apply prompt-injection defenses, and provide **no** Administrator AI configuration page.

## 12. Attendance and QR Scanner Integration (Replaces RFID)
> **Approved Scope Note:** All commercial RFID requirements (`US-075`) are permanently replaced by the in-app **QR Code Webcam Scanner & Student Digital ID QR** implementation. Do not implement RFID hardware/webhook endpoints.

- **US-075 (Fulfilled via QR Scanner):** As an Administrator, I want to record daily student attendance (in `Asia/Colombo` local date) via Student Digital ID QR Code webcam scanning—or via the Manual Attendance modal when camera permissions/hardware are unavailable—with same-day duplicate-scan idempotency (preserving first check-in time and alerting the operator) and full support for `PRESENT`, `LATE`, `ABSENT`, and `EXCUSED` statuses.
- **US-076:** As a Student, I want to view my `presentDays`, `lateDays`, `absentDays`, `excusedDays`, `eligibleDays` (`present + late + absent`), attendance percentage `Math.round(((present + late) / eligibleDays) × 100)` (displaying `"No Data"` when `eligibleDays == 0`), and `>= 80%` eligibility standing.
- **US-077:** As a Teacher, I want to view authorized student attendance records and term attendance summaries strictly for my assigned Academic Levels/Groups (`403` for unassigned groups).
- **US-078:** As an Administrator, I want to view academy-wide attendance KPIs, daily logs, class rosters, and CSV attendance exports (sanitized against spreadsheet formula injection).

## 13. Parent Portal
- **US-079:** As a Parent, I want to access a dedicated Parent Portal dashboard showing my linked child or children (with a child switcher for multi-child accounts, and a clear empty state when zero children are linked).
- **US-080:** As a Parent, I want to view my linked child's enrolled Subjects.
- **US-081:** As a Parent, I want to view my linked child's assignment statuses (`PENDING`, `SUBMITTED`, `OVERDUE`, `GRADED`), marks, and teacher feedback.
- **US-082:** As a Parent, I want to view my linked child's released physical term examination marks and Cambridge qualification results (unreleased draft results remain hidden).
- **US-083:** As a Parent, I want to view attendance summaries and `80%` eligibility standing for my linked child or children.
- **US-084:** As a Parent, I want to view and download `RELEASED` Term Academic Report PDFs for my linked children; **otherwise**, unreleased (`GENERATED`/draft) reports or unlinked students are rejected with HTTP `403`/`404`.
- **US-085:** As a Parent, I want to access only children linked to my account so that any attempt to query an unlinked `studentId` is rejected with HTTP `403`.

## 14. Term Academic Reports
- **US-086:** As a Student, I want to select an Academic Year and Term and download my official `RELEASED` Term Academic Report PDF; unreleased reports are not downloadable.
- **US-086A:** As an Administrator, I want to generate, review, and release Term Academic Reports for an Academic Group and Term (`GENERATED` → `RELEASED`) so that underlying term marks lock immutably and Students and linked Parents are notified and granted PDF download access.
- **US-087:** As the System, I want to generate a standardized multi-page Term Academic Report PDF containing institute details, student details, Academic Level/Group, all enrolled Subjects (paginating cleanly beyond 14 subjects), physical term examination marks, assignment marks, composite weighted totals (default `60% Exam / 40% Assignments`, configurable per class subject, single-rounded for display), and term attendance summary.
- **US-088:** As the System, I want to exclude AI Learning Assistant activity and detailed MCQ topic analytics from the official Term Academic Report PDF.
- **US-089:** As a Parent, I want to view and download `RELEASED` Term Academic Reports for my linked children (consistent with `US-084`).
- **US-090:** As the System, I want to restrict Term Academic Report access strictly to the owning Student, their linked Parent(s), and authorized Administrators (`403` for unrelated users).

## 15. Notifications
- **US-091:** As a Student, I want to receive in-app notifications for published assignments, graded results, recorded attendance, released term reports, and academy announcements (see Notification Event Matrix in `docs/SYSTEM_SPECIFICATION.md` §7).
- **US-092:** As a Teacher, I want to receive in-app notifications for new essay submissions, completed MCQ assignments, and academy announcements.
- **US-093:** As a Parent, I want to receive in-app notifications (identifying the relevant child) for recorded attendance, graded results, released term reports, and academy announcements concerning my linked children.
- **US-094:** As an Administrator, I want to compose, target (`ALL`, `STUDENTS`, `TEACHERS`, `PARENTS`, or specific Academic Group), send, and view broadcast academy announcements.

## 16. Security, Audit Logging, Backup, and Recovery
- **US-095:** As the System, I want to record immutable `audit_logs` entries (actor ID, action, entity, entity ID, IP address, timestamp) for all security-sensitive and administrative events enumerated in `docs/SYSTEM_SPECIFICATION.md` §8.
- **US-096:** As the System, I want to produce AES-256-GCM encrypted, SHA-256 checksummed backups of all application tables (`npm run db:backup`) so that academic records are protected against data loss.
- **US-097:** As an authorized system operator, I want to restore application data from verified encrypted backups (`npm run db:restore`); **otherwise**, if the archive is tampered, corrupted, or decrypted with an invalid key, restore must abort atomically without overwriting existing data.
- **US-098:** As the System, I want to enforce mandatory upload extension allowlists, 50 MB size limits, magic-byte signature verification, and sandboxed download headers on every upload; if an optional external antivirus scanner (e.g., ClamAV) is configured in deployment, infected files are rejected (`400`), otherwise baseline signature and sandbox protections remain mandatory.
- **US-099:** As the System, I want to keep all API keys and integration secrets (`JWT_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`, `SMTP_PASS`, `REDIS_*`, `STORAGE_SERVICE_KEY`) strictly on the backend so they are never bundled into frontend client code (`NEXT_PUBLIC_*`) or leaked in API responses.

## 17. Extended Academic Operations (Approved Expansion: Cambridge Grading, Promotions & Archives)
- **US-100:** As an Administrator, I want to manage Cambridge Grading Schemes and grade boundaries (`INTERNAL` and `CAMBRIDGE` scopes) without retroactively mutating already-released result snapshots.
- **US-101:** As an Administrator, I want to configure Cambridge Syllabus Options, Assessment Components (weights, max raw marks), Examination Series (`DRAFT` → `OPEN` → `LOCKED` → `PUBLISHED`), and per-series Grade Thresholds.
- **US-102:** As a Teacher, I want to enter Cambridge component marks for my assigned Subjects and Groups, validating optional AS-to-A-Level carry-forward entries for matching student, matching subject, `AS_LEVEL` qualification, and the 13-month CAIE carry-forward window (`400` on violation).
- **US-103:** As an Administrator, I want to release verified Cambridge qualification results (`DRAFT` → `VERIFIED` → `RELEASED`) so that Students and linked Parents can view official grades (`A*–U`, `9–1`, `a–e`, `Checkpoint 0–50`, PUM scores, Core tier caps, and AS fallback awards).
- **US-104:** As a Teacher, I want to create and manage multiple internal physical Examinations per term (`MONTHLY_TEST`, `MID_TERM`, `END_TERM`, `MOCK_EXAM`, `PRACTICAL`, `OTHER`) strictly scoped to my assigned cohorts (`403` for unassigned cohorts).
- **US-105:** As a Teacher, I want to assign remedial practice tasks from the Topic Performance Diagnostics view for students scoring below `50%` (`Weak`) within my assigned cohorts.
- **US-106:** As a Student, I want to switch between my active Academic Year and historical Academic Years in a read-only archive view so that I can inspect past subjects, marks, attendance, and released reports without modifying archived records.
- **US-107:** As a Student (or linked Parent), I want to view Annual Academic Reports summarizing performance across all released terms of an Academic Year.
- **US-108:** As an Administrator, I want to run year-end batch Student Promotions (`PROMOTED`, `RETAINED`, `GRADUATED`, `TRANSFERRED`) between Academic Years with full audit history in `student_promotions`.
