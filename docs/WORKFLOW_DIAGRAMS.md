# LPF IntelliLearn — System Workflow & State Transition Diagrams

These diagrams define the authoritative state transitions, preconditions, postconditions, and negative (`Else`) error flows for the highest-risk LPF IntelliLearn workflows (resolving Phase 02 `SPEC-004`).

---

## 1. Unified Assignment & MCQ AI-Lockout Lifecycle (`US-034`–`US-042`, `US-070`)

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Teacher creates Assignment (MCQ or ESSAY)
    DRAFT --> DRAFT: Edit details / Add or edit MCQ questions (US-038)
    DRAFT --> PUBLISHED: Teacher publishes (triggers ASSIGNMENT notification)

    state PUBLISHED {
        [*] --> NOT_STARTED
        NOT_STARTED --> IN_PROGRESS: Student opens unexpired MCQ (AI LOCKED: 403 AI_SUSPENDED_DURING_EXAM)
        IN_PROGRESS --> SUBMITTED: Student submits MCQ before deadline (Auto-marked, AI UNLOCKED)
        IN_PROGRESS --> EXPIRED_LOCK_CLEARED: Deadline passes (Late submit blocked 400 DEADLINE_EXPIRED, AI UNLOCKED)

        NOT_STARTED --> ESSAY_SUBMITTED: Student uploads Essay before deadline (Magic-byte + 50MB check)
        ESSAY_SUBMITTED --> ESSAY_SUBMITTED: Resubmit before deadline & before grading (New submission_version)
        ESSAY_SUBMITTED --> GRADED: Teacher enters awardedMark (0..maxMark) & feedback
        GRADED --> GRADED: Teacher updates mark while Term Report != RELEASED
        GRADED --> LOCKED: Term Report RELEASED (Edits rejected 409 Conflict)
    }
```

---

## 2. Official Term Academic Report Lifecycle (`US-086`, `US-086A`, `US-087`–`US-090`)

```mermaid
sequenceDiagram
    actor Admin
    participant API as Backend API (@lpf/api)
    participant DB as PostgreSQL
    actor Student
    actor Parent

    Admin->>API: POST /api/v1/student/reports/release (groupId, termId)
    API->>DB: Verify ADMIN role & compute 60/40 single-rounded scores (exclude AI & MCQ topics)
    DB-->>API: Persist term_reports (status = RELEASED) & lock physical_exam_marks
    API-->>Admin: 200 OK (Released count)
    API-)Student: REPORT notification
    API-)Parent: REPORT notification

    Student->>API: GET /api/v1/student/reports/pdf?termId=...
    alt Report status == RELEASED & requester is owner
        API-->>Student: 200 application/pdf (Multi-page PDF, US-088 compliant)
    else Report not released or unauthorized
        API-->>Student: 403 / 404 JSON Error
    end

    Parent->>API: GET /api/v1/parent/children/:studentId/reports/:reportId/pdf
    alt Parent linked to studentId AND report status == RELEASED
        API-->>Parent: 200 application/pdf
    else Unlinked child or draft report
        API-->>Parent: 403 / 404 JSON Error
    end
```

---

## 3. QR Code Attendance & Manual Fallback Flow (`US-075`–`US-078`)

```mermaid
flowchart TD
    A[Admin opens Attendance Portal] --> B{Webcam permission granted?}
    B -- Yes --> C[Scan Student Digital ID QR Code]
    B -- No / Camera unavailable --> D[Open Manual Attendance Modal<br/>Default date: Asia/Colombo local date]
    C --> E[POST /api/v1/admin/attendance/mark]
    D --> E
    E --> F{Valid studentId or QR token?}
    F -- No --> G[400 Bad Request]
    F -- Yes --> H{Already PRESENT today<br/>in Asia/Colombo?}
    H -- Yes --> I[Preserve original check-in time<br/>Return alreadyMarked: true]
    H -- No --> J[Upsert attendance_records + audit_logs]
    J --> K[Notify Student & linked Parent<br/>Recalculate Present+Late / Eligible >= 80%]
```

---

## 4. Authentication, OTP Password Recovery & Session Revocation (`US-001`–`US-005`, `US-011`)

```mermaid
flowchart TD
    L1[User submits Email + Password] --> L2{Rate limit OK?<br/>15/15m per email+IP}
    L2 -- Exceeded --> L3[429 Too Many Requests]
    L2 -- OK --> L4{Argon2id verified &<br/>user.is_active == true?}
    L4 -- No --> L5[401 INVALID_CREDENTIALS]
    L4 -- Yes --> L6[Create user_sessions row + HS256 JWT + HttpOnly Cookie]

    R1[Forgot Password] --> R2[Generate 6-digit OTP<br/>15m expiry, max 5 attempts]
    R2 --> R3[Send OTP via SMTP]
    R3 --> R4{Valid OTP &<br/>8-128 char password?}
    R4 -- Wrong < 5 --> R5[400 INVALID_RESET_CODE]
    R4 -- Wrong >= 5 --> R6[400 RESET_CODE_LOCKED]
    R4 -- Valid --> R7[Update Argon2id hash & revoke all prior user_sessions]

    D1[Admin deactivates user or changes role] --> D2[Revoke all user_sessions in DB + invalidate cache]
    D2 --> D3[Subsequent API calls fail closed with 401/403]
```
