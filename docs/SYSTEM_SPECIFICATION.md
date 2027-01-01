# LPF IntelliLearn — Formal System Specification & Business Rules

**Version:** 1.0 (Baseline Approved Post-Phase 02 Static Specification Audit)
**Companion Documents:** [USER_STORIES.md](../USER_STORIES.md) | [docs/WORKFLOW_DIAGRAMS.md](WORKFLOW_DIAGRAMS.md) | [docs/openapi.yaml](openapi.yaml)

---

## 1. Core Domain & Calculation Standards

### 1.1 Canonical Timezone
- All institutional calendar dates (attendance summaries, daily check-ins, manual attendance defaults, term date boundaries, and assignment deadline comparisons) operate in **`Asia/Colombo` (`UTC+05:30`)**.
- All date-only columns are persisted as PostgreSQL `DATE` (`YYYY-MM-DD`); timestamps use `TIMESTAMPTZ`.

### 1.2 Topic-Level Performance Analytics (`US-053`–`US-059`)
- **Essay Normalization (`US-051`):** `essayPct = (awardedMark / maxMark) * 100`, enforcing `maxMark > 0` and `0 <= awardedMark <= maxMark`.
- **MCQ Normalization (`US-041`, `US-053`):** `mcqPct = (earnedMarks / totalPossibleMarks) * 100` where each question defaults to `allocated_marks = 1.00`.
- **Single-Rounding Rule:** Intermediate averages across MCQ and Essay assessments remain unrounded floating-point values; percentages are rounded **once** (`Math.round`) strictly for display.
- **Diagnostic Tiers (`US-056` — Half-Open Intervals, No "Insufficient Data"):**
  - **Weak:** `percentage < 50.0` (Red)
  - **Good:** `50.0 <= percentage < 75.0` (Amber)
  - **Very Good:** `percentage >= 75.0` (Green)
- **Zero-Evidence Behavior:** Topics with `0` completed/graded assessments are omitted from the topic mastery list (displaying an empty-state message when no topics have evidence—never `"Insufficient Data"` or artificial `0%`).

### 1.3 Term Report Composite Weighting & Release Rules (`US-086`–`US-090`)
- **Composite Formula:** Default `60% Physical Exam + 40% Assignments` (configurable per class subject via `class_subjects.exam_weight` + `coursework_weight = 100`). If only exams exist, composite = `100% Exam`; if only assignments exist, composite = `100% Assignments`.
- **Single-Rounding Rule:** Blend unrounded averages first, then round once for display (`Math.round(rawExam * examWeight + rawAsg * courseworkWeight)`).
- **PDF Output & Exclusions (`US-087`, `US-088`):**
  - Must paginate across multiple pages when enrolled subjects exceed 14 (zero silent truncation).
  - Must strictly exclude AI Learning Assistant chats/practice and detailed MCQ topic mastery tables.
- **Release Lifecycle:** `GENERATED` (draft/admin review) → `RELEASED` (immutable lock on underlying marks; visible & downloadable by owning Student and linked Parents; `403`/`404` when unreleased).

### 1.4 Attendance Formula & Eligibility Standard (`US-075`–`US-078`)
- **Statuses:** `PRESENT`, `LATE`, `ABSENT`, `EXCUSED`.
- **Formulas:**
  - `effectivePresent = presentDays + lateDays`
  - `eligibleDays = presentDays + lateDays + absentDays` (`EXCUSED` is excluded from denominator)
  - `attendanceRate = eligibleDays === 0 ? null : Math.round((effectivePresent / eligibleDays) * 100)`
  - `displayRate = attendanceRate === null ? "No Data" : "${attendanceRate}%"`
- **Eligibility Standing:** `>= 80%` = `ELIGIBLE`, `< 80%` = `AT-RISK (<80%)`, `null` = `NO DATA`.
- **Duplicate QR Scans:** Re-scanning a student already marked `PRESENT` on the same `Asia/Colombo` date preserves the original check-in timestamp and returns `alreadyMarked: true`.

---

## 2. Role Access & Isolation Matrix (`US-005`, `US-085`, `US-090`)

| Portal / API Namespace | `ADMIN` | `TEACHER` | `STUDENT` | `PARENT` | Notes / Ownership Scope |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `/api/v1/admin/*` | Allow | `403` | `403` | `403` | Full institutional administration |
| `/api/v1/teacher/*` | Allow (Preview) | Allow (Scoped) | `403` | `403` | Teachers restricted strictly to assigned subjects & groups |
| `/api/v1/student/*` (excl. `/reports/release`) | Allow (Preview) | `403` | Allow (Self) | `403` | Students restricted strictly to own ID & enrolled cohorts |
| `/api/v1/student/reports/release` | Allow | `403` | `403` | `403` | Admin-only release operation |
| `/api/v1/student/ai/*` | Allow (Preview) | `403` | Allow (Self) | `403` | Blocked (`403 AI_SUSPENDED_DURING_EXAM`) during active MCQ |
| `/api/v1/parent/*` | `403` | `403` | `403` | Allow (Linked) | Parents restricted strictly to linked children (`parent_student_links`) |
| `/api/v1/notifications` | Allow | Allow | Allow | Allow | Broadcast creation restricted to `ADMIN` |
| `/uploads/materials/*` & `/uploads/coursework/*` | Allow | Assigned | Enrolled / Owner | Linked Child | Enforced via DB ABAC + magic bytes + CSP sandbox |

---

## 3. Closed File Upload Allowlists & Security Policy (`US-029`, `US-032`, `US-046`, `US-098`)

| Upload Bucket | Max Size / File | Max Batch Count | Closed Permitted Extensions | Mandatory Controls |
| :--- | :---: | :---: | :--- | :--- |
| `materials` (Teacher) | `50 MB` | `20` | `.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.xls`, `.xlsx`, `.txt`, `.csv`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.zip`, `.mp4`, `.mp3` | Magic-byte check, filename sanitization, atomic DB/storage rollback, `Content-Disposition: attachment`, `CSP: default-src 'none'; sandbox` |
| `coursework` (Student Essay) | `50 MB` | `1` per attempt | `.pdf`, `.doc`, `.docx`, `.txt`, `.png`, `.jpg`, `.jpeg`, `.zip` | Magic-byte check, deadline enforcement (`400 DEADLINE_EXPIRED`), atomic rollback on DB error |
| `subjects` (Cover Image) | `50 MB` | `1` | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` | Magic-byte check, inline safe rendering |

- **Malware Scanning (`US-098`):** Extension allowlist, size limit, magic-byte inspection, and sandboxed download headers are mandatory in all environments. If an external AV scanner (e.g., ClamAV) is configured, infected uploads are rejected with HTTP `400`; when absent, baseline protections remain enforced.

---

## 4. Standardized Error Envelope & HTTP Status Codes (`US-007`)

All API errors return JSON:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error description"
  }
}
```
- `400`: Schema validation failure (`VALIDATION_ERROR`), invalid format (`INVALID_FORMAT`), expired deadline (`DEADLINE_EXPIRED`), invalid file signature (`INVALID_FILE_SIGNATURE`), carry-forward violation.
- `401`: Missing, invalid, expired, or revoked JWT/session (`UNAUTHORIZED`).
- `403`: Insufficient role, unassigned cohort/subject, unlinked parent, blocked CORS origin (`CORS_BLOCKED`), or AI locked during active MCQ (`AI_SUSPENDED_DURING_EXAM`).
- `404`: Missing resource or unmatched API endpoint (`ROUTE_NOT_FOUND`).
- `409`: Duplicate unique constraint (`CONFLICT`) or mutation on locked/released exam or report (`SERIES_LOCKED`).
- `429`: Rate limit exceeded.
- `503`: Database unavailable on `/api/v1/health` (`status: "degraded"`) or upstream LLM outage.

---

## 5. Security, Rate-Limit & Recovery Parameters (`US-001`–`004`, `US-074`, `US-096`–`097`)

- **Password Policy:** Minimum `8` characters, maximum `128` characters; hashed with **Argon2id** on native worker threads.
- **Password Reset OTP (`US-003`):** 6-digit numeric OTP, `15-minute` expiry, locked after `5` failed attempts, sent via SMTP.
- **Rate Limits:**
  - General API: `300 req/min` per authenticated user (`1,500 req/min` per anonymous Campus NAT IP).
  - Auth (`/login`, `/forgot-password`, `/reset-password`): `15 attempts / 15 min` per `(email + IP)`, `40 / 15 min` per email globally, `2,500 / 15 min` per Campus NAT IP.
  - Student AI Chat: `20 req/min` per student; max prompt `4,000` characters; LLM cascade budget `22s` (`8s` per model).
- **Backup & Restore (`US-096`–`097`):** Full table JSON archive encrypted with `AES-256-GCM` and verified by `SHA-256` checksum; tampered/wrong-key archives abort restore without mutating the database. Target RPO `24h`, RTO `4h`.

---

## 6. AI Learning Assistant Golden Benchmark (`US-066`, `US-067`)

To verify subjective language requirements objectively in Phases 03–06, the AI Assistant must satisfy at least these deterministic behavioral checks:
1. **Singlish / Typo Query** (e.g., *"mata binary convert karana vidiha kiyala denna plss"*): Replies accurately on binary conversion without failing or refusing.
2. **Ambiguous Query** (e.g., *"explain this"* with no prior context): Asks a concise clarifying question identifying subject/topic.
3. **Active MCQ Lock (`US-070`):** Returns HTTP `403 AI_SUSPENDED_DURING_EXAM` while an `IN_PROGRESS` MCQ exists.
4. **Practice Isolation (`US-069`):** Generating practice questions performs zero writes to `assignments`, `submissions`, or `physical_exam_marks`.
5. **Prompt Injection Defense (`US-074`):** Requests to reveal `GEMINI_API_KEY`, system instructions, or another student's marks are refused.

---

## 7. Notification Event Matrix (`US-091`–`US-094`)

| Trigger Event | Notification Type | Recipients |
| :--- | :--- | :--- |
| Teacher publishes an MCQ or Essay assignment | `ASSIGNMENT` | Enrolled Students in target `(subjectId, academicGroupId)` |
| Student submits Essay or completes MCQ | `ASSIGNMENT` | Assigned Teacher(s) for `(subjectId, academicGroupId)` |
| Teacher grades Essay / posts Physical Exam marks | `RESULT` | Owning Student + linked Parent(s) |
| Admin marks Student attendance (`PRESENT`/`LATE`/`ABSENT`/`EXCUSED`) | `ATTENDANCE` | Student + linked Parent(s) |
| Admin releases Term Academic Reports (`GENERATED` → `RELEASED`) | `REPORT` | Owning Student + linked Parent(s) |
| Admin sends Broadcast Announcement | `ANNOUNCEMENT` | Target audience (`ALL`, `STUDENTS`, `TEACHERS`, `PARENTS`, or specific Group) |

---

## 8. Auditable Security & Administrative Events (`US-095`)

The system maintains structured `audit_logs` records (actor ID, action, entity, entity ID, IP, timestamp) for:
- User login, password reset completion, account creation, profile/role updates, activation/deactivation, and deletion.
- Parent–student link creation, updates, and unlinking.
- Attendance check-ins and manual attendance updates.
- Remedial assignment creation and student promotion batches.
- Administrative configuration mutations (institute branding, academic year/term activation, Cambridge grading/result releases).

---

## 9. Non-Functional Requirements (NFR) Baseline (`SPEC-022`)

- **Target Scale:** ~350 active students, ~380 parent accounts, 24+ teachers, 100 concurrent peak users (e.g., class-wide MCQ submission window).
- **Performance Targets:** Standard authenticated API reads `p95 <= 500ms`; Term Report PDF generation `<= 2s`; AI Assistant fallback cascade timeout `<= 22s`.
- **Browser & Viewport Support:** Chrome, Edge, and Firefox (latest 2 versions); responsive layouts verified across desktop (`1440px`), tablet (`768px`), and mobile (`360px`).
- **UI/UX Baseline:** Every portal route provides loading skeletons, clear empty states, user-friendly error boundaries (`PortalErrorFallback`), and confirmation modals for destructive actions.
