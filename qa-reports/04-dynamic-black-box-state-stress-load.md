# Phase 04: ගතික කළු-පෙට්ටි පරීක්ෂණය (කොටස B) — තත්ත්ව යන්ත්‍ර, කාල නියම කිරීම්, සමගාමීත්වය, පුනරාවර්තනය, ආතතිය, භාරය සහ අනුභූතික පරීක්ෂණ
*(Ron Patton, "Software Testing" — Part II, Chapter 5: Testing the Software with Blinders On, pp. 80–91 මත පදනම්ව)*

**පරීක්ෂා කළ පද්ධතිය:** LPF IntelliLearn (`SE-Project-23`) — මධ්‍යගත ඉගෙනුම් හා අධ්‍යයන කළමනාකරණ වේදිකාව
**පරීක්ෂණ ක්‍රමවේදය:** දැඩි ගතික කළු-පෙට්ටි චර්යාත්මක පරීක්ෂණය (*Strict Dynamic Black-Box Behavioral Testing*). සජීවීව ක්‍රියාත්මක වන Next.js වෙබ් අතුරුමුහුණත (`:3000`), Express REST API (`:4000`), සහ PostgreSQL 16 (`:5432`) පද්ධතියට පිටතින්ම HTTP ඉල්ලීම්, සමගාමී තරඟ හානෙස් සහ සජීවී බ්‍රව්සර් ක්‍රියාකාරකම් මගින් පරීක්ෂා කරන ලදී. **කිසිදු යෙදුම් source code ගොනුවක් (`apps/*/src`) කියවීමක් හෝ වෙනස් කිරීමක් සිදු නොකළේය.**
**පාදක කොමිට් ස්නැප්ෂොට්:** `5721ded` (පෙර Phase 03/04 දෝෂ නිවැරදි කිරීම් වලින් පසු පූර්ණ නැවත පරීක්ෂාව සහ සීමාවන් ඉක්මවා යාමේ පරීක්ෂණ — *Beyond-Limit Retesting*).

---

## 1. විධායක තත්ත්ව සහ ප්‍රත්‍යස්ථතා පරීක්ෂණ සාරාංශය (Executive State & Resilience Testing Summary)

### 1.1 පරීක්ෂණ පරිසරය සහ ටෙලිමෙට්‍රි සැකසුම
- **මෙහෙයුම් පද්ධතිය සහ දෘඪාංග:** Ubuntu 24.04 Linux VM (`4 vCPU`, `15 GiB RAM`, `85 GB` නිදහස් තැටි ඉඩ), Node.js `v22.23.5`, PostgreSQL `16.16`.
- **නිෂ්පාදන ගොඩනැගීම් (Production Builds):** `@lpf/shared`, `@lpf/api` (`npm run start:api`), `@lpf/web` (`npm run start:web`).
  - **Backend API (`http://localhost:4000/api/v1`, PID `10220`):** ආරම්භක ටෙලිමෙට්‍රි — `VmRSS = 59.18 MB` (`60,596 kB`), `Threads = 11`, `FDs = 23`, PostgreSQL සම්බන්ධතා = `2` (`GET /api/v1/health` → `200 OK`, `database: "connected"`).
  - **Frontend Web (`http://localhost:3000`, PID `10813`):** ආරම්භක ටෙලිමෙට්‍රි — `VmRSS = 164.34 MB` (`168,288 kB`), `Threads = 15`, `FDs = 28` (`GET /login` → `200 OK`).
- **පරීක්ෂණ ගිණුම්:** සියලුම භූමිකා 4 (`ADMIN`, `TEACHER`, `STUDENT`, `PARENT`) ආවරණය වන පරිදි හුදකලා QA ගිණුම්, බහු-දරු දෙමාපිය ගිණුම්, පවරා නොමැති ගුරු ගිණුම්, ශුන්‍ය-දත්ත ගිණුම් සහ භාර පරීක්ෂණය සඳහා සැබෑ API මගින් නිර්මාණය කළ **ශිෂ්‍යයින් 350 + ගුරුවරුන් 24 + දෙමාපියන් 30** (මුළු පරිශීලකයින් `445`).

### 1.2 සමස්ත පරීක්ෂණ ක්‍රියාත්මක කිරීමේ බිඳවැටීම
- **Stages 2–3 (තත්ත්ව සංක්‍රාන්ති, නීති 1–5, Dirty Flags, දෝෂ ප්‍රතිසාධනය සහ සජීවී බ්‍රව්සර් UI):** මුළු පරීක්ෂණ **29** (API `23` + සජීවී බ්‍රව්සර් UI `6`) → **Pass: 15**, **Fail: 14**
- **Stage 4 (සමගාමී තරඟ තත්ත්ව සහ නරක කාල නියම කිරීම්):** මුළු තරඟ හානෙස් **13** (`RACE-01` – `RACE-13`, `10×`–`20×` සමගාමී ඉල්ලීම්) → **Pass: 11**, **Fail: 2** (`RACE-02`, `RACE-09` — තහවුරු කළ සජීවී තරඟ දෝෂ 2)
- **Stage 5 (පුනරාවර්තන, ආතති, 350-ශිෂ්‍ය භාර, 100-පරිශීලක පිපිරුම් සහ තත්පර 60 සංයුක්ත Soak):** මුළු සජීවී HTTP ඉල්ලීම් **3,460+** (`150× PDF`, `60× Upload/DL/Delete`, `50× Login/Me/Logout`, `100× AI CRUD`, `10× Aborted 12MB`, `20×1MB` & `49MB` payloads, `100× QR burst`, `100× MCQ open+submit burst`, `2,347` combined soak ඉල්ලීම්) + තත්පර 70 නිෂ්ක්‍රීය FD ක්ෂය වීමේ පරීක්ෂාව.
- **Stage 6 (අනුභූතික, "Dumb User", දෝෂ-පොකුරු සහ සැකසංකා):** විමර්ශන **11** → **Confirmed Bugs: 7**, **Disproven Hunches: 2**, **Pass/Verified Fixes: 2**.
- **මෙම අදියරේදී තහවුරු වූ සමස්ත සජීවී දෝෂ:** **14 (`P4-NEW-001` – `P4-NEW-014`)** — **Critical: 4**, **High: 5**, **Medium: 4**, **Low: 1**.

### 1.3 නිරීක්ෂණය වූ ඉහළම අවදානම් දෝෂ 5 (Top 5 Highest-Severity Bugs)
1. **`P4-NEW-001` (Critical — Term Report Release සම්පූර්ණ බිඳවැටීම):** `POST /api/v1/student/reports/release` සඳහා යවන සෑම වලංගු ඉල්ලීමක්ම **`HTTP 500` PostgreSQL `42P08` (`inconsistent types deduced for parameter $7`)** ලෙස අසමත් වේ. මෙය නිල වාර වාර්තා නිකුත් කිරීමේ සමස්ත ක්‍රියාවලිය (`US-086A`) සහ නිකුත් කිරීමෙන් පසු ලකුණු අගුළු දැමීම (`US-050`, `US-061`) සම්පූර්ණයෙන්ම අවහිර කරයි.
2. **`P4-NEW-002` (Critical — සමගාමී Logout තරඟ දෝෂය `RACE-09`):** Cold-cache තත්ත්වයකදී `POST /api/v1/auth/logout` සමඟ සමගාමීව ආරක්ෂිත API ඉල්ලීම් 15ක් යැවූ විට, අවලංගු කළ JWT ටෝකනය session cache එකට නැවත පූරණය වී **Logout සාර්ථක වූ පසුත් (`0ms` සහ `1,500ms+` පසු) `HTTP 200 OK` ලබා දෙමින් පරිශීලකයා ලොග් වී සිටියි** (පරීක්ෂණ වට 3න් 2කදී සෘජුවම ප්‍රතිනිෂ්පාදනය විය).
3. **`P4-NEW-003` (Critical — පරිපාලක ස්වයං-පහත හෙළීමේ ආරක්ෂාව නොමැති වීම `US-009`):** `PUT /api/v1/admin/users/usr_admin_01` මගින් `admin@lpf.lk` හට තමන්ගේම භූමිකාව `STUDENT` බවට පහත හෙළීමට **`HTTP 200 OK`** ලබා දුන් අතර, ඒ සමඟම තම පරිපාලක සැසිය අවලංගු වී (`401 TOKEN_REVOKED`) පද්ධතියෙන් පිටමං විය.
4. **`P4-NEW-004` (Critical — මාතෘකා මකා දැමීමෙන් ලකුණු දුන් පැවරුම් විනාශ වීම `ST-19`):** දැනටමත් ප්‍රකාශයට පත් කර, ශිෂ්‍යයා ඉදිරිපත් කර, ගුරුවරයා ලකුණු දුන් (`GRADED`) Essay පැවරුමකට සම්බන්ධ Topic එකක් `DELETE /api/v1/teacher/topics/:id` මගින් මැකීම **`200 OK`** ලෙස සාර්ථක වී, `409 ACTIVE_SUBMISSIONS_EXIST` ආරක්ෂාව මඟහැර ලකුණු දුන් පැවරුම cascade-delete කර (`GET -> 404`) ශිෂ්‍යයාගේ මාතෘකා ප්‍රගති දත්ත මකා දමයි.
5. **`P4-NEW-005` & `P4-NEW-006` (High — දෙමාපිය-දරු Unlink ව්‍යාජ සාර්ථකත්වය සහ අසීමිත තැටි ගබඩා කාන්දුව):** `PUT /api/v1/admin/parent-student-links/:parentId` වෙත `{ studentIds: [child1] }` යැවූ විට **`200 OK`** දුන්නද ඉවත් කළ දරුවා unlink නොවී දෙමාපියන්ට දිගටම ප්‍රවේශ විය හැකිය (`US-013`). ඊට අමතරව `DELETE /api/v1/teacher/materials/:id` මගින් දත්ත සමුදායෙන් මකන සෑම ගොනුවක්ම **100%ක්ම භෞතික තැටියේ ඉතිරි වේ** (`REP-B`: `+60` ගොනු, `LOAD-FILE`: **`+69 MB`** කාන්දුව, `STRESS-03`: අතරමඟ නැවැත්වූ uploads වලින් `+24 MB` ඉතිරි වීම).

---

## 2. කළු-පෙට්ටි තත්ත්ව සංක්‍රාන්ති සිතියම් — සියලුම මූලික වැඩප්‍රවාහ 7 (Black-Box State Transition Maps)

*(සෑම සිතියමක්ම `docs/WORKFLOW_DIAGRAMS.md` සමඟ සසඳමින් Ron Patton ගේ අනිවාර්ය අංග 3ම පැහැදිලිව දක්වයි: **අනන්‍ය තත්ත්ව (Unique States)**, **ප්‍රේරක ආදාන/කොන්දේසි (Triggering Inputs/Conditions)**, සහ **ඇතුළත්වීමේ/පිටවීමේ කොන්දේසි සහ ප්‍රතිදාන (Entry/Exit Set Conditions & Outputs)**.)*

### 2.1 සත්‍යාපනය, සැසි සහ ගිණුම් ජීවන චක්‍රය (Authentication, Session & Account Lifecycle)
```mermaid
stateDiagram-v2
    [*] --> LoggedOut: ආරම්භක තත්ත්වය [Auth cookie හෝ Bearer JWT නැත | Out: /login හෝ 307 redirect]
    LoggedOut --> AuthError: POST /auth/login (වැරදි මුරපදය / අක්‍රිය ගිණුම)\n[Set: fail counter +1 | Out: 401 INVALID_CREDENTIALS]
    AuthError --> RateLimited: එකම email+IP මත අසාර්ථක උත්සාහයන් >=15 (15m)\n[Set: lock window | Out: 429; වෙනත් පරිශීලකයින්ට 200]
    AuthError --> LoggedIn: නිවැරදි අක්තපත්‍ර සමඟ නැවත උත්සාහය\n[Set: user_sessions row + HttpOnly cookie | Out: 200 + JWT]
    LoggedOut --> LoggedIn: POST /auth/login (වලංගු අක්තපත්‍ර & is_active=true)\n[Set: session + role portal redirect | Out: 200]
    LoggedOut --> SmtpUnavailable: POST /auth/forgot-password (SMTP සකසා නැති විට)\n[Set: no OTP | Out: 503 EMAIL_NOT_CONFIGURED]
    LoggedOut --> OtpRequested: POST /auth/forgot-password (SMTP සක්‍රීය විට)\n[Set: 6-digit OTP 15m TTL | Out: 200 uniform ack]
    OtpRequested --> PasswordReset: POST /auth/reset-password (වලංගු OTP + 8-128 pw)\n[Set: Argon2id hash, revoke all sessions | Out: 200]
    OtpRequested --> OtpLocked: වැරදි OTP 5ක්\n[Set: OTP අවලංගු වේ | Out: 400 RESET_CODE_LOCKED]
    LoggedIn --> LoggedOut: POST /auth/logout\n[Set: session revoked, cookie cleared | Out: 200 | BUG P4-NEW-002: cold-cache race මගින් 200 දිගටම]
    LoggedIn --> Deactivated: Admin PATCH /admin/users/:id/status {isActive:false}\n[Set: is_active=false, revoke sessions | Out: 200 -> පසුව 401]
    LoggedIn --> RoleChanged: Admin PUT /admin/users/:id (නව role)\n[Set: role updated, revoke sessions | Out: 200 -> 401 TOKEN_REVOKED | BUG P4-NEW-003: Admin ස්වයං-පහත හෙළීම]
    Deactivated --> LoggedOut: Admin නැවත සක්‍රීය කිරීම {isActive:true}\n[Set: is_active=true | Out: පැරණි JWT තවමත් 401; නව login අවශ්‍යයි]
```

### 2.2 ඒකාබද්ධ පැවරුම් ජීවන චක්‍රය — ගුරු + ශිෂ්‍ය (Unified Assignment Lifecycle)
```mermaid
stateDiagram-v2
    [*] --> Draft: Teacher POST /teacher/assignments (isPublished=false)\n[Set: hidden from students | Out: 201 Draft | BUG P4-NEW-011: active term නැතිනම් 409]
    Draft --> Draft: PUT විස්තර හෝ POST /questions (MCQ ප්‍රශ්න 1..N)\n[Set: questions saved | Out: 200]
    Draft --> Published: PUT {isPublished:true} හෝ සෘජු POST {isPublished:true}\n[Set: visible to cohort | Out: 200/201 | BUG P4-NEW-012: PUT හරහා publish කළ විට ASSIGNMENT notif නැත]
    Published --> ActiveMcqAttempt: Student GET /student/assignments/:id/mcq\n[Set: IN_PROGRESS row, AI LOCKED | Out: 200 questions | BUG P4-NEW-008: F5 reload පිළිතුරු මකා timer 30:00 කරයි]
    ActiveMcqAttempt --> McqSubmitted: Student POST /mcq-submit (answers >=1, deadline පෙර)\n[Set: GRADED, AI UNLOCKED, topic analytics updated | Out: 200 score/pct/tier]
    ActiveMcqAttempt --> BlankSubmitError: Student POST /mcq-submit {answers:{}}\n[Set: attempt සුරැකේ | Out: 400 EMPTY_SUBMISSION]
    ActiveMcqAttempt --> ClosedExpired: Deadline කල් ඉකුත් වීම\n[Set: AI ස්වයංක්‍රීයව UNLOCKED | Out: late submit -> 400 DEADLINE_EXPIRED]
    Published --> EssaySubmitted: Student POST /essay-submit (<=50MB valid signature)\n[Set: SUBMITTED v1..N | Out: 200 attemptNumber]
    EssaySubmitted --> EssaySubmitted: ලකුණු දීමට සහ deadline පෙර නැවත ඉදිරිපත් කිරීම\n[Set: new version | Out: 200 attemptNumber+1]
    EssaySubmitted --> EssayGraded: Teacher POST /grade (0..maxMark)\n[Set: GRADED, student resubmit blocked (400 ALREADY_GRADED) | Out: 200 + topic tier updated]
    EssayGraded --> EssayGraded: Teacher නැවත ලකුණු දීම (40 Weak -> 85 Very Good)\n[Set: updated mark & tier | Out: 200 | BUG P4-NEW-009: maxMark වෙනස් කළ විට stale %]
    EssayGraded --> CascadeDeleted: Teacher DELETE /teacher/topics/:id\n[BUG P4-NEW-004: 409 guard මඟහැර GRADED පැවරුම 404 වී analytics මැකේ]
```

### 2.3 ශිෂ්‍ය AI ඉගෙනුම් සහායකයා සහ විභාග අඛණ්ඩතා අගුළු (Student AI Assistant & Assessment-Integrity Lock)
```mermaid
stateDiagram-v2
    [*] --> Idle: Student Dashboard [සක්‍රීය IN_PROGRESS MCQ නැත | Out: AI sidebar සබැඳිය දිස්වේ]
    Idle --> ChatActive: POST /student/ai/conversations + POST /messages\n[Set: chat thread persisted, student context loaded | Out: 200 AI reply]
    ChatActive --> RateLimited: ශිෂ්‍යයෙකුට 20 req/min ඉක්මවීම\n[Set: window cap | Out: 429 AI_RATE_LIMIT_EXCEEDED]
    ChatActive --> LlmErrorState: Gemini API අක්‍රිය / වලංගු නොවන යතුර\n[BUG P4-NEW-007: 503 වෙනුවට 500 SERVER_ERROR + අභ්‍යන්තර Gemini දෝෂ පණිවිඩය පෙන්වයි]
    Idle --> LockedDuringMcq: Student කල් ඉකුත් නොවූ MCQ විවෘත කිරීම\n[Set: IN_PROGRESS lock | Out: 5/6 AI APIs -> 403; BUG P4-NEW-010: DELETE /conversations/:id -> 200 & UI /student/ai-assistant lock banner නැත]
    ChatActive --> LockedDuringMcq: Tab A හි MCQ විවෘත කළ විට Tab B හි AI භාවිතය\n[Out: POST /messages, GET/POST /conversations -> 403 AI_SUSPENDED_DURING_EXAM]
    LockedDuringMcq --> Idle: MCQ Submit කිරීම හෝ Deadline කල් ඉකුත් වීම\n[Set: lock ඉවත් වේ | Out: AI නැවත 200 OK & sidebar සබැඳිය දිස්වේ]
```

### 2.4 ඉගෙනුම් ද්‍රව්‍ය උඩුගත කිරීම සහ ධුරාවලි කළමනාකරණය (Learning Materials Upload & Hierarchy)
```mermaid
stateDiagram-v2
    [*] --> Idle: Teacher Materials Hub [Subject / Topic / Subtopic තෝරා ගැනීම]
    Idle --> ValidatingUpload: POST /teacher/materials (1..20 files, <=50MB/file)\n[Check: extension, magic bytes, batch <=20, size <=50MB]
    ValidatingUpload --> ValidationFailed: >20 files (400 TOO_MANY_FILES) / >50MB (400 FILE_TOO_LARGE) / spoofed bytes (400 INVALID_FILE_SIGNATURE)\n[Out: 400 error banner; reload නොකර නැවත උත්සාහ කළ හැක]
    ValidatingUpload --> ClientAborted: උඩුගත කිරීම අතරමඟ සම්බන්ධතාව විසන්ධි වීම\n[BUG P4-NEW-006: 2/10 aborted 12MB ගොනු තැටියේ ඉතිරි වේ (+24MB)]
    ValidatingUpload --> PublishedMaterial: DB transaction සාර්ථක වීම\n[Set: Topic/Subtopic ස්වයංක්‍රීයව සෑදේ, ගොනු සුරැකේ | Out: 201 + sandboxed CSP download]
    PublishedMaterial --> PublishedMaterial: PUT /teacher/materials/:id (පාර-දත්ත සංස්කරණය)\n[Out: 200 updated]
    PublishedMaterial --> Deleted: DELETE /teacher/materials/:id\n[Set: DB row මැකේ, download 403 | BUG P4-NEW-006: 100% භෞතික ගොනු තැටියේ ඉතිරි වේ!]
```

### 2.5 ගුරු ලකුණු දීම සහ භෞතික වාර විභාග ලකුණු ඇතුළත් කිරීම (Teacher Marking & Physical Exam Marks)
```mermaid
stateDiagram-v2
    [*] --> CleanForm: /teacher/marks හෝ /grade විවෘත කිරීම [Dirty=false]
    CleanForm --> DirtyEdits: ගුරුවරයා ලකුණු හෝ ප්‍රතිපෝෂණ වෙනස් කිරීම\n[BUG P4-NEW-013: UI Dirty-Flag warning නොමැත; sidebar click මගින් වෙනස්කම් මැකේ]
    DirtyEdits --> ValidationError: mark <0, >maxMark, null හෝ NaN\n[Out: 400 VALIDATION_ERROR; null තවදුරටත් 0 බවට පත් නොවේ]
    ValidationError --> DirtyEdits: නිවැරදි ලකුණ ඇතුළත් කර නැවත සුරැකීම
    DirtyEdits --> StaleConflict: සමගාමී ලකුණු දීමේදී පැරණි expectedUpdatedAt\n[Out: 409 STALE_SUBMISSION_VERSION]
    DirtyEdits --> SavedMarks: POST /teacher/marks/physical හෝ /grade\n[Set: DB සුරැකේ, Topic Performance ගණනය වේ | Out: 200 OK]
    SavedMarks --> ReleaseLockBlocked: Admin POST /student/reports/release\n[BUG P4-NEW-001: 500 PG 42P08 නිසා RELEASED අගුළු තත්ත්වයට පිවිසිය නොහැක!]
```

### 2.6 QR පැමිණීමේ ස්කෑනරය සහ දැනුම්දීම් නල මාර්ගය (QR Attendance & Notification Pipeline — විශ්‍රාම ගැන්වූ RFID වෙනුවට)
```mermaid
stateDiagram-v2
    [*] --> ScannerReady: Admin /admin/attendance [විශ්‍රාම ගැන්වූ /webhooks/attendance -> 404; UI හි RFID වචන නැත]
    ScannerReady --> ManualFallback: Webcam අවසර නැති / Manual Tab තේරීම\n[Out: Manual Attendance Modal (Asia/Colombo දිනය)]
    ScannerReady --> ValidatingScan: POST /admin/attendance/mark (QR_WEBCAM / MANUAL)
    ManualFallback --> ValidatingScan: Manual ඉදිරිපත් කිරීම
    ValidatingScan --> InvalidAttendance: වලංගු නොවන දිනය (1800/3000) හෝ නොදන්නා ශිෂ්‍ය ID\n[Out: 400 VALIDATION_ERROR]
    ValidatingScan --> RecordedFirst: අද දින තවම සලකුණු කර නැත\n[Set: attendance_records + audit_logs | Out: 200 alreadyMarked=false + 1x Student/Parent notification]
    ValidatingScan --> DuplicateIdempotent: අද දින දැනටමත් PRESENT සලකුණු කර ඇත\n[Set: මුල් වේලාව සුරැකේ | Out: 200 alreadyMarked=true (20x race හිදී 19/20 නිවැරදියි)]
```

### 2.7 නිල වාර අධ්‍යයන වාර්තා PDF සහ දෙමාපිය බහු-දරු නිරීක්ෂණය (Official Term Report PDF & Parent Multi-Child Monitoring)
```mermaid
stateDiagram-v2
    [*] --> PortalLoaded: Student හෝ Parent Dashboard [Parent ශුන්‍ය-දරු -> empty state 200]
    PortalLoaded --> ChildSelected: Parent දරුවා A හෝ B තේරීම\n[Check: parent_student_links ABAC | Out: 200; සම්බන්ධ නැති දරුවා -> 403]
    ChildSelected --> UnlinkAttempted: Admin PUT /admin/parent-student-links/:parentId\n[BUG P4-NEW-005: 200 OK නමුත් දරුවා unlink නොවේ! DELETE මගින් පමණක් සියල්ල unlink වේ]
    PortalLoaded --> ReportUnreleased: Term Report නිකුත් කර නැත\n[Out: Student GET /student/reports/pdf -> 404 REPORT_NOT_RELEASED]
    ReportUnreleased --> ReleaseCrashed: Admin POST /student/reports/release\n[BUG P4-NEW-001: 500 PG 42P08 (inconsistent types deduced for parameter $7)]
    PortalLoaded --> DiagnosticPdfReady: Teacher GET /teacher/performance/export-pdf\n[Out: 200 application/pdf (150x repetition හිදී 0 leaks)]
```

---

## 3. සමතුල්‍යතා-අඩු කළ තත්ත්ව සහ සංක්‍රාන්ති ක්‍රියාත්මක කිරීමේ සටහන (Equivalence-Reduced State & Transition Execution Log — Rules 1–5 + Dirty Flags + Live UI)

| Test ID | වැඩප්‍රවාහය (Workflow) | තේරීම් නීතිය (Selection Rule) | තත්ත්ව අනුපිළිවෙළ (State Sequence) | අපේක්ෂිත තත්ත්ව විචල්‍ය සහ ප්‍රතිදානය | සත්‍ය ලෙස නිරීක්ෂණය කළ තත්ත්වය සහ ප්‍රතිදානය | තත්ත්වය (Status) |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `ST-00` | Startup / Calendar | Visit All (Initial State) | Fresh `db:migrate` → `GET /auth/current-term` → `POST /teacher/assignments` | සක්‍රීය වාරයක් තේරී තිබිය යුතුය; assignment `201` | වාර 3ම `status:"in-progress"` & `is_current_session:false`; `/current-term` = `Term 3 - 2026`, නමුත් assignment `409 ACADEMIC_TERM_REQUIRED`! | **Fail (`P4-NEW-011`)** |
| `ST-01` | Auth Lifecycle | Error+Recovery | LoggedOut → Wrong PW (`401`) → Valid PW (`200`) | `401 INVALID_CREDENTIALS` → `200 OK` | `bad=401:INVALID_CREDENTIALS`, `good=200` | **Pass** |
| `ST-02` | Auth Lifecycle | Common | LoggedIn → `POST /auth/logout` → Reuse Token | `before=200`, `logout=200`, `after=401` | `before=200`, `logout=200`, `after=401` | **Pass** |
| `ST-03` | Auth Lifecycle | Error+Recovery (SMTP Outage) | `POST /auth/forgot-password` (no SMTP) → Invalid OTP | Graceful `503 EMAIL_NOT_CONFIGURED` & `400 INVALID_RESET_CODE` | `fp=503:EMAIL_NOT_CONFIGURED`, `badOtp=400:INVALID_RESET_CODE` | **Pass** |
| `ST-04` | Auth Lifecycle | Least Common / Retest `P4-BUG-005` | Active → Deactivate (`{isActive:false}` ×2) → Login → Reactivate → Old JWT | `after=401`, repeat `401`, `oldJwt=401` | `active=200`, `d1=200`, `after=401`, `d2=200`, `loginDeact=401`, `react=200`, `oldJwt=401` | **Pass** |
| `ST-05` | Auth Lifecycle | Least Common | Active `STUDENT` → Admin Role=`TEACHER` → Old JWT `/student/*` | `roleChg=200`, `oldJwt=401 TOKEN_REVOKED` | `roleChg=200`, `oldJwt=401:TOKEN_REVOKED` | **Pass** |
| `ST-05B` | Auth Lifecycle | Random / Retest `P4-BUG-005` | `PATCH /admin/users/:id/status` with empty `{}` twice | Idempotent (නැවත යැවූ විට සක්‍රීය නොවීම) | `call1=200 (isActive=false)` → `call2=200 (isActive=true)` (blind toggle) | **Fail (`P4-NEW-014`)** |
| `ST-06` | Learning Materials | Common + Error+Recovery | Spoofed EXE (`400`) → Upload (`201`) → Edit (`200`) → Student DL (CSP sandbox) → Unauth (`401`) → Unassigned Teacher Del (`403`) → Owner Del (`200`) → Post-Del DL (`403`) | සියලුම සංක්‍රාන්ති නිවැරදිව සහ sandbox headers සමඟ | `bad=400`, `good=201`, `edit=200`, `dl=200 (CSP: default-src 'none'; sandbox)`, `unauth=401`, `tbDel=403`, `del=200`, `postDel=403` *(DB pass, නමුත් disk leak `P4-NEW-006`)* | **Pass** |
| `ST-07` | Unified Assignment (MCQ) | Common | Draft (hidden) → Add 10 Qs → `PUT {isPublished:true}` → Check Student Notification | `draftVisible=false`, `pub=200`, `ASSIGNMENT` notification ලැබීම | `draft=201`, `draftVisible=false`, `saveQs=200`, `pub=200`, **`notif=false`** (Draft→Publish හිදී දැනුම්දීම නොයවයි!) | **Fail (`P4-NEW-012`)** |
| `ST-08` | AI Exam Lock | Hidden Flag / Retest `P4-BUG-003` | Open MCQ → Probe ALL **6** `/student/ai/*` routes (`GET/POST /conversations`, `GET/DELETE /conversations/:id`, `POST /messages`, `GET /suggested-prompts`) | සියලුම 6ම `403 AI_SUSPENDED_DURING_EXAM` | 5/6 `403`, **නමුත් `DELETE /student/ai/conversations/:id` → `200 OK`!** | **Fail (`P4-NEW-010`)** |
| `ST-08B` | Unified Assignment (MCQ) | Dumb User / Retest `P4-BUG-006` | Active MCQ → Submit `answers: {}` | `400 EMPTY_SUBMISSION` | `400 EMPTY_SUBMISSION` (උත්සාහය සුරැකිණි) | **Pass** |
| `ST-09` | Unified Assignment (MCQ) | Common | Submit 8/10 → Auto-Mark (`80%`) → AI Unlock → Duplicate Submit | `sub=200 (8/10, 80%)`, `aiAfter=200`, `dup=400 ALREADY_SUBMITTED` | `sub=200 (8/10, pct=80)`, `aiAfter=200`, `dup=400:ALREADY_SUBMITTED` | **Pass** |
| `ST-10` | Unified Assignment (MCQ) | Least Common / Retest `P4-BUG-004` + Beyond | Submitted MCQ → Teacher Unpublish, Delete, ReplaceQs, Change `maxMark` | සියලුම විනාශකාරී වෙනස්කම් `400`/`409` අවහිර වීම | `unpub=409`, `del=409`, `replQs=400` (Pass), **නමුත් `PUT {maxMark:50}` → `200 OK`!** | **Fail (`P4-NEW-009`)** |
| `ST-11` | AI Exam Lock | Least Common (Timer Expiry) | Open MCQ (4.5s deadline) → AI Locked (`403`) → Wait 5.5s → AI Unlocked & Late Submit Blocked | `aiLocked=403`, `aiAfterExp=200`, `lateSub=400 DEADLINE_EXPIRED` | `start=200`, `aiLocked=403`, `aiAfterExp=200`, `lateSub=400:DEADLINE_EXPIRED` | **Pass** |
| `ST-12` | Unified Assignment (Essay) | Common + Least Common + Error+Recovery | Spoof (`400`) → v1 → v2 → Null Grade (`400`) → Grade 40 (`Weak`) → Resub Blocked (`400`) → Re-grade 85 (`Very Good`) → `49.99` (`Weak`) → Edit `maxMark:200` | `maxMark` වෙනස් කිරීම අවහිර විය යුතුය | `spoof=400`, `v1=1`, `v2=2`, `gNull=400`, `resubAfter=400:ALREADY_GRADED`, `49.99` නිවැරදියි — **නමුත් `PUT {maxMark:200}` → `200 OK` වී `perfAfter=85%` ලෙස stale විය!** | **Fail (`P4-NEW-009`)** |
| `ST-13` | Term Reports & Parent | Common + Hidden Flag | Unreleased PDF (`404`) → Multi-Child (`C1/C2=200`, Unlinked=`403`) → Admin `POST /student/reports/release` → Student/Parent PDF | `release=200`, `sPdf=200`, `pPdf=200` | `exam=201`, `pmBad=400`, `pmGood=200`, `prePdf=404:REPORT_NOT_RELEASED`, `c1=200`, `c2=200`, `unlinked=403`, **`release=500 PG 42P08`**! | **Fail (`P4-NEW-001`)** |
| `ST-14` | Teacher Marking Lock | Least Common (`US-050`, `US-061`) | Released Report → Edit Physical Exam Mark & Re-grade Essay | දෙකම `409 Conflict` | `ST-13` (`500 42P08`) නිසා release අසමත් වූයෙන් දෙකම `200 OK` ලෙස සංස්කරණය විය (Blocked by `P4-NEW-001`) | **Fail (`P4-NEW-001`)** |
| `ST-15` | Parent Multi-Child | Least Common (`US-013`) | Parent views Child 1 & 2 → Admin `PUT /parent-student-links/:parentId {studentIds:[c1]}` → Parent queries Child 2 | `unlink=200`, `c2Dash=403`, `c2Att=403` | `PUT -> 200 OK ("updated successfully")`, **නමුත් `c2Dash=200`, `c2Att=200`** (දරුවා unlink නොවීය! `DELETE` පමණක් සියල්ල ඉවත් කරයි) | **Fail (`P4-NEW-005`)** |
| `ST-16` | Attendance QR Pipeline | Common + Error+Recovery | Retired RFID (`404`) → `PRESENT` → Duplicate (`alreadyMarked=true`) → `LATE`/`ABSENT`/`EXCUSED` → Bad Date (`1800`/`3000`) | `rfid=404`, `dup=true`, `badDate=400`, `EXCUSED` හරයෙන් ඉවත් වී `66.7%` | `rfid=404`, `att1=200(dup=false)`, `attDup=200(dup=true)`, `badDate=400`, `eligibleDays=3`, `attendanceRate=66.7` | **Pass** |
| `ST-17` | AI Outage Fallback | Error+Recovery (Stress) | Invalid Gemini API Key → `POST /student/ai/conversations/:id/messages` | `503` retryable student message, රහස්/අභ්‍යන්තර දෝෂ කාන්දු නොවීම | **`HTTP 500 SERVER_ERROR`**: `"All Gemini models failed. Last error: API key not valid..."` | **Fail (`P4-NEW-007`)** |
| `ST-18` | Institute Profile | Dirty Flag (API) | Read → `PUT motto` → Persist Check → Revert Original | `put=200`, `persisted=true`, `revert=200` | `put=200`, `persisted=true`, `revert=200` | **Pass** |
| `ST-19` | Curriculum / Assignment Seam | Random / Destructive | `DELETE /teacher/topics/:id` (GRADED Essay සම්බන්ධ Topic) | `409` අවහිර විය යුතුය | **`delRefTopic=200 OK`** → `essayAfter=404` (ලකුණු දුන් Essay පැවරුම සහ analytics මැකී ගියේය!) | **Fail (`P4-NEW-004`)** |
| `ST-20` | Auth + MCQ Seam | Least Common | Open MCQ → Admin Deactivate mid-attempt → Submit (`401`) → Reactivate → Fresh Login → AI still locked (`403`) → Submit (`200`) | `subDeact=401`, `aiStillLocked=403`, `subRelogin=200` | `open=200`, `deact=200`, `subDeact=401`, `aiStillLocked=403`, `subRelogin=200` | **Pass** |
| `ST-21` | Notifications & RBAC | Hidden Flag + Error | Unread → Read → Read (idempotent) + Malformed JSON + Cross-role 403 (`Student→Admin`, `Admin→Parent`, `Parent→Teacher`) | `m1=200`, `m2=200`, `badJson=400:INVALID_JSON`, සියලුම cross-role `403` | `m1=200`, `m2=200`, `badJson=400:INVALID_JSON`, `s→a=403`, `a→p=403`, `p→t=403` | **Pass** |
| `UI-01` | Student Portal UI | Visit All (Startup + RBAC) | Login `/student/home` → Paste `/admin/users` & `/teacher/marks` | Role sidebar හුදකලාව + `/student/home` වෙත redirect | Sidebar හි Student සබැඳි පමණි; `/admin/users` සහ `/teacher/marks` දෙකම `/student/home` වෙත ආරක්ෂිතව redirect විය | **Pass** |
| `UI-02` | Active MCQ UI | Dirty Flag + Dumb User (F5) | `/student/assignments/:id/mcq` → Q1 තේරීම (`1 of 3`) → Refresh (`F5`) | තේරීම සුරැකී තිබීම හෝ `beforeunload` අනතුරු ඇඟවීම; timer නැවත ආරම්භ නොවීම | අනතුරු ඇඟවීමක් නොමැතිව **Q1 තේරීම මැකී (`0 of 3`) timer එක නැවත `30:00 Remaining` වෙත reset විය!** (`"automatically saved"` පොරොන්දුව කඩවේ) | **Fail (`P4-NEW-008`)** |
| `UI-03` | AI Exam Lock UI | Dumb User (Direct URL) | Active MCQ අතරතුර සෘජුවම `/student/ai-assistant` විවෘත කිරීම | Exam-Lock banner පෙන්වීම + chat input අක්‍රීය කිරීම | Backend `403` console දෝෂ දුන්නද, **UI හි lock banner නොපෙන්වා `"Online • Socratic Mode"` සහ සක්‍රීය prompt box පෙන්වයි!** | **Fail (`P4-NEW-010`)** |
| `UI-04` | Teacher Create UI | Dirty Flag (UI) | `/teacher/assignments/create` → Clean exit (no warn) → Title ටයිප් කර sidebar `"Learning Materials"` click කිරීම | Clean exit නිශ්ශබ්දව; Dirty exit හිදී unsaved warning | Clean exit Pass; **Dirty exit හිදී කිසිදු warning නොමැතිව `"Unsaved Dirty Assignment"` නිශ්ශබ්දව මැකී ගියේය** | **Fail (`P4-NEW-013`)** |
| `UI-05` | Admin Profile UI | Dirty Flag (UI) | `/admin/institute-profile` → Motto වෙනස් කර save නොකර `/admin/attendance` click කිරීම | Unsaved-changes confirmation dialog | **කිසිදු අනතුරු ඇඟවීමක් නොමැතිව වෙනස්කම් නිශ්ශබ්දව නැති විය** (නැවත පැමිණි විට මුල් motto පෙන්වයි) | **Fail (`P4-NEW-013`)** |
| `UI-06` | Admin Attendance & CSP | Visible State + Console | `/admin/attendance` RFID පරීක්ෂාව + සියලු පිටු console දෝෂ | Zero `"RFID"`, Zero CSP/404 console errors | `"RFID"` වචන `0`යි (QR Scanner පිරිසිදුයි, `NO_CARD_MAPPED` පමණි); **නමුත් සෑම පිටුවකම CSP `img-src` මගින් `https://lpf.lk/logo.png` අවහිර වේ + `/favicon.ico` `404`** | **Fail (`P4-NEW-014`)** |

---

## 4. තරඟ තත්ත්ව සහ නරක කාල නියම කිරීම් සටහන (Race Condition & Bad-Timing Execution Log)

| Race ID | ඉලක්කගත තත්ත්වය / සංක්‍රාන්තිය | සමගාමී ප්‍රේරකය / බාධා සැකසුම | අපේක්ෂිත ආරක්ෂිත ප්‍රතිඵලය | සත්‍ය ලෙස නිරීක්ෂණය කළ චර්යාව | තත්ත්වය |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `RACE-01` | MCQ ද්විත්ව-ඉදිරිපත් කිරීම (`20×` සීමාව ඉක්මවා) | `Promise.all` මගින් එකවර `20` `POST /student/assignments/:id/mcq-submit` | හරියටම `1× 200`, `19× 400 ALREADY_SUBMITTED`, `0× 500` | `ok=1`, `5xx=0`, `{"200:OK":1,"400:ALREADY_SUBMITTED":19}` | **Pass** |
| `RACE-02` | Cross-Tab Active MCQ + AI අගුළු (`11×`) | Tab A හි Active MCQ + Tab B මගින් සියලුම AI endpoints 6 වෙත `11` සමගාමී ඉල්ලීම් | සියලුම `11`ම `403 AI_SUSPENDED_DURING_EXAM` | `10× 403`, **`1× 200 OK`** (`DELETE /student/ai/conversations/:id` අගුළු මඟහැරියේය!) | **Fail (`P4-NEW-010`)** |
| `RACE-03` | සමගාමී Essay ලකුණු දීම + ප්‍රගති කියවීම් | එකම `expectedUpdatedAt` සමඟ `5` සමගාමී `POST /grade` + `5` lock-නැති grade & `5` `GET /student/performance` | `0× 500`; optimistic lock පැරණි ලිවීම් `409` ප්‍රතික්ෂේප කිරීම | `5xx=0`, `optDist={"200:OK":1,"409:STALE_SUBMISSION_VERSION":4}`, `mixDist={"200:OK":10}` | **Pass** |
| `RACE-04` | සමගාමී අනුපිටපත් QR පැමිණීම් (`20×`, `P4-BUG-002` නැවත පරීක්ෂාව) | එකම ශිෂ්‍යයාට එකම දිනයට `1ms` තුළ `20` සමගාමී `POST /admin/attendance/mark` + පිරිසිදු ශිෂ්‍යයෙකු මත notification ගණන | `1× alreadyMarked:false`, `19× alreadyMarked:true`, `0× 500`, notification `+1` පමණි | `dupFalse=1`, `dupTrue=19`, `5xx=0`, පිරිසිදු ශිෂ්‍ය සත්‍යාපනය: `notifBefore=0 → notifAfter=1` (`ATTENDANCE`) | **Pass** |
| `RACE-05` | සමගාමී අනුපිටපත් පරිශීලක සහ දෙමාපිය-දරු සබැඳි (`10×+10×`) | එකම ඊමේල් සඳහා `10× POST /admin/users` + `10× POST /admin/parent-student-links` | හරියටම `1× 201` user, `9× 409`, `0× 500` | `userCreated=1`, `409=9`, `5xx=0`, `pDist={"201:OK":10}` (idempotent upsert, `0× 500`) | **Pass** |
| `RACE-06` | ශිෂ්‍ය MCQ ඉදිරිපත් කිරීම අතරමඟ ගුරු Unpublish / Delete | එකවර `POST /mcq-submit` + `PUT {isPublished:false}` + `DELETE /assignments/:id` | `0× 500`; `IN_PROGRESS` ඇති බැවින් unpublish සහ delete `409` අවහිර වීම | `sub=200:OK`, `unpub=409:ACTIVE_SUBMISSIONS_EXIST`, `del=409:ACTIVE_SUBMISSIONS_EXIST` | **Pass** |
| `RACE-07` | පරිශීලක අක්‍රිය කිරීම එදිරිව `20×` සමගාමී ඉල්ලීම් (`P4-BUG-001` 4× පරීක්ෂාව) | `PATCH /status {isActive:false}` + `20× GET /student/dashboard-overview` + `0ms..1000ms` පසු පරීක්ෂණ 5 | අක්‍රිය කළ පසු සියලුම පරීක්ෂණ `401` | `deact=200`, `postChecks=[0ms:401, 50ms:401, 200ms:401, 500ms:401, 1000ms:401]` | **Pass** |
| `RACE-08` | සමගාමී Essay ගොනු උඩුගත කිරීම (`10×` Double-Click) | එකම ශිෂ්‍යයා එකම Essay පැවරුමට `10` සමගාමී `POST /essay-submit` | `0× 500` (unique constraint බිඳවැටීමක් නැත) | `5xx=0`, `{"200:OK":1,"409:CONFLICT":9}` | **Pass** |
| `RACE-09` | **සමගාමී Logout එදිරිව `15×` Cold-Cache ඉල්ලීම්** | නව Login → ක්ෂණිකව `Promise.all([POST /auth/logout, 15× GET /student/dashboard-overview])` → `0ms`, `1500ms` පසු පරීක්ෂාව | Logout පසු සියලුම පරීක්ෂණ `401` | **වට 3න් 2කදී අසමත්:** `logout=200`, `inFlight200=15`, **`post0ms=200`, `post1500ms=200`** (Logout වූ JWT තවමත් සක්‍රීයයි!) | **Fail (`P4-NEW-002`)** |
| `RACE-10` | සමගාමී භෞතික විභාග ලකුණු සුරැකීම (`10×`) | එකම ශිෂ්‍ය/විභාගයට `10` සමගාමී `POST /teacher/marks/physical` | `0× 500` (deadlock නැත) | `5xx=0`, `{"200:OK":10}` | **Pass** |
| `RACE-11` | සමගාමී සක්‍රීය වාර මාරු කිරීම (`12×`) | වාර 3ක් අතර `12` සමගාමී `PATCH /admin/academic-terms/:id/active` | `0× 500` සහ අවසානයේ හරියටම `1` වාරයක් පමණක් සක්‍රීය වීම | `5xx=0`, `activeTermsCount=1`, `{"200:OK":12}` | **Pass** |
| `RACE-12` | සමගාමී නව Topic/Subtopic ස්වයං-නිර්මාණය (`10×`) | එකම නව `topicName` සමඟ `10` සමගාමී `POST /teacher/materials` | `0× 500` සහ අනුපිටපත් නොමැතිව හරියටම `1` Topic පමණක් | `5xx=0`, `distinctTopicIds=1`, `{"201:OK":1,"409:CONFLICT":9}` | **Pass** |
| `RACE-13` | සමගාමී AI Rate-Limiter පරමාණුකත්වය (`25×`) | එකම ශිෂ්‍යයාගෙන් `25` සමගාමී `POST /student/ai/.../messages` | හරියටම `20` අවසර + `5× 429` | `{"400:VALIDATION_ERROR":20,"429:AI_RATE_LIMIT_EXCEEDED":5}` | **Pass** |

---

## 5. පුනරාවර්තන, ආතති, භාර සහ සංයුක්ත ටෙලිමෙට්‍රි වාර්තාව (Repetition, Stress, Load & Combined Telemetry Report)

### 5.1 පුනරාවර්තන, ආතති, භාර සහ සංයුක්ත ප්‍රතිඵල වගුව
| පරීක්ෂණ වර්ගය | වැඩ භාරය (Workload Summary) | ඉල්ලීම් / කාලය | HTTP තත්ත්ව බිඳවැටීම | ප්‍රමාදය (`avg / p50 / p95 / max`) | API/Web මතකය, FDs, DB Pool සහ තැටි ගබඩාව | නිගමනය (Verdict) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Repetition A (PDF)** | `150×` `GET /teacher/performance/export-pdf` | `150 req` | `200: 150`, `err: 0` | `9ms / 8ms / 12ms / 28ms` | API RSS: `80.76 → 84.15 MB` (`+3.39 MB`); FDs `25 → 26`; PG `3` | **Pass (PDF RAM කාන්දුවක් නැත)** |
| **Repetition B (Files)** | `60×` Upload → Download → Delete material චක්‍ර | `180 req` | `201/200: 180`, `err: 0` | `8ms / 7ms / 14ms / 33ms` | API RSS: `84.15 → 88.74 MB`; FDs `26 → 26`; **තැටි ගොනු: `8 → 68` (`+60` අනාථ ගොනු!)** | **Fail (`P4-NEW-006` — 100% තැටි කාන්දුව)** |
| **Repetition C (Auth)** | `50×` Login → `/auth/me` → Logout (ගිණුම් 5ක් හරහා) | `150 req` | `200: 150`, `err: 0` | `17ms / 6ms / 46ms / 103ms` | API RSS: `88.74 → 87.45 MB` (`-1.29 MB`); FDs `26`; PG `3` | **Pass (Argon2id/Session ස්ථාවරයි)** |
| **Repetition D (AI CRUD)** | `100×` AI Conversation Create → List → Delete | `300 req` | `200: 280`, `429: 20` *(300/min සීමාව)* | `5ms / 5ms / 9ms / 25ms` | API RSS: `87.45 → 94.25 MB`; FDs `26` | **Pass (300/min rate limit නිවැරදියි)** |
| **Stress-01 (LLM Outage)** | වලංගු නොවන Gemini යතුර සමඟ `5×` AI පණිවිඩ | `5 req` | **`500:SERVER_ERROR: 5`** | `100ms / 90ms / 158ms / 158ms` | සේවාදායකය බිඳ නොවැටුණි, නමුත් අභ්‍යන්තර Gemini දෝෂය පිටවේ | **Fail (`P4-NEW-007`)** |
| **Stress-02 (SMTP Outage)** | SMTP නොමැතිව `5×` `POST /auth/forgot-password` | `5 req` | `503:EMAIL_NOT_CONFIGURED: 5` | `5ms / 4ms / 6ms / 6ms` | ස්ථාවරයි | **Pass (ආරක්ෂිත 503 ප්‍රතිචාරය)** |
| **Stress-03 (Aborted Uploads)** | `10×` `12 MB` multipart uploads `15ms` දී abort කිරීම | `10 req` | `AbortError: 10`; Health `200` | — | API RSS: `106.47 MB`; **තැටි ගොනු: `68 → 70` (`0 → 24 MB`, `+24 MB` අනාථ ගොනු!)** | **Fail (`P4-NEW-006`)** |
| **Stress-04 (Auth Rate Limit)** | එකම ඊමේල් වෙත `18×` වැරදි Login + වෙනත් ශිෂ්‍ය Login | `19 req` | `401: 15`, `429: 3` (`#16` සිට); වෙනත් ශිෂ්‍ය `200` | — | Campus NAT IP මත අනෙක් ශිෂ්‍යයින් අවහිර නොවේ | **Pass** |
| **Load-File (Max Payload)** | `20×1MB` batch, `21`-file reject, `49 MB` single PDF, `51 MB` reject + Delete | `6 req` | `20×1MB=201 (301ms)`, `21=400 TOO_MANY_FILES`, `49MB=201 (2082ms)`, `51MB=400 FILE_TOO_LARGE`, `del=200` | `25ms – 2082ms` | API RSS: `106.47 → 188.89 (peak) → 224.86 MB`; **තැටි: `24 → 93 MB` (`+69 MB` මැකීමෙන් පසුවත් කාන්දු!)** | **Fail (`P4-NEW-006` — 69 MB කාන්දුව)** |
| **Load-Scale (`350+` ශිෂ්‍යයින්)** | සැබෑ API මගින් ශිෂ්‍යයින් `350` + ගුරු `24` + දෙමාපිය `30` (මුළු `445`) → API 7ක පරීක්ෂාව | `35 req` (`4.9s` seed) | සියල්ල `200 OK` (`5xx: 0`) | `p95`: Users `26–28ms`, Dash `10ms`, Att `10–12ms`, Perf `11ms`, PDF `12ms` | සියලුම reads NFR `p95 <= 500ms` ට වඩා බොහෝ වේගවත්; `total=445` නිවැරදියි | **Pass** |
| **Load-Burst-QR (`100×`)** | එකවර ශිෂ්‍යයින් `100` දෙනෙකුගේ උදෑසන QR පැමිණීම | `100 req` (`558ms` wall) | `200: 100`, `5xx: 0` | `385ms / 391ms / 501ms / 542ms` | API RSS: `113.32 MB`, FDs `143` | **Pass / Watch (`p95 501ms` ≈ 500ms සීමාව)** |
| **Load-Burst-MCQ (`100×`)** | එකවර ශිෂ්‍යයින් `100` MCQ විවෘත කිරීම + `100` Submit කිරීම | `200 req` (`372ms` + `438ms`) | Open `200: 100`; Submit `200: 100` (`5xx: 0`) | Open `p95 361ms`; Submit `p95 416ms` | API RSS: `118.22 MB`, FDs `144`, PG Conns `21` | **Pass (NFR `<=500ms` තුළ)** |
| **Combined Soak (`60s`)** | රැළි `333`: PDF + Student Dash/Perf + Admin Dash/Att + `{bad_json` + Web `/login` + LLM Outage | **`2,347 req`** (`60s`) | `200: 1,998`, `400: 333`, **`500: 16`** *(LLM Outage)* | `20ms / 19ms / 30ms / 122ms` | API RSS: `121.85 → 125.39 → 126.58 → 127.25 MB`; Web RSS: `164.36 → 187.30 MB` | **Partial (LLM 500 හැර ඉතා ස්ථාවරයි)** |
| **Post-Idle Cooldown (`70s`)** | Soak පසු තත්පර `70`ක් නිෂ්ක්‍රීයව තබා FD/Pool ක්ෂය වීම මැනීම | `70s` | — | — | API: **`127.25 → 89.51 MB`**, **`FDs 142 → 22`**, **`PG 18 → 1`**; Web: `187.30 MB`, `FDs 28` | **Pass (FD/Socket කාන්දු නැති බව ඔප්පු විය!)** |

---

## 6. අනුභූතික පරීක්ෂණ සහ සැකසංකා සටහන (Heuristic Testing & Hunches Log — "Dumb User", Bug Clusters & Intuition)

| ID | කාණ්ඩය | පරීක්ෂා කළ චර්යාව / සැකසංකාව | ප්‍රතිඵලය සහ නිගමනය |
| :--- | :--- | :--- | :--- |
| `DUMB-01` | Dumb User (F5 Mid-MCQ) | MCQ ප්‍රශ්න 1ට පිළිතුර තෝරා, UI හි `"Your selection is automatically saved"` පණිවිඩය තිබියදීම බ්‍රව්සරය **Refresh (F5)** කිරීම. | **Confirmed Bug (`P4-NEW-008`):** අනතුරු ඇඟවීමක් නොමැතිව තේරීම මැකී (`0 of 3`) countdown timer එක `30:00 Remaining` වෙත reset විය. |
| `DUMB-02` | Dumb User (Direct URLs) | Active MCQ අතරතුර සෘජුවම `/student/ai-assistant` සහ වෙනත් භූමිකා URLs (`/admin/users`, `/teacher/marks`) ලිපින තීරුවේ ඇතුළත් කිරීම. | **Mixed:** `/admin/users` සහ `/teacher/marks` ආරක්ෂිතව `/student/home` වෙත redirect විය (**Pass**); නමුත් `/student/ai-assistant` හි exam-lock UI banner නොපෙන්වා `"Online • Socratic Mode"` පෙන්වීය (**Confirmed Bug `P4-NEW-010`**). |
| `DUMB-03` | Dumb User (Blank MCQ) | පිළිතුරු 0ක් (`answers: {}`) සමඟ MCQ submit කිරීම (`P4-BUG-006` නැවත පරීක්ෂාව). | **Pass (Fix Verified):** `400 EMPTY_SUBMISSION` ලෙස ප්‍රතික්ෂේප වී ශිෂ්‍යයාගේ උත්සාහය සුරැකිණි. |
| `HUNCH-01` | Bug Cluster (Session Cache) | පෙර `P4-BUG-001` (deactivation cache race) නිවැරදි කර තිබූ බැවින්, සමගාමී **`POST /auth/logout`** සඳහාත් cold-cache race තිබේදැයි සැක කර පරීක්ෂා කිරීම. | **Confirmed Critical Bug (`P4-NEW-002`):** Cold-cache වට 3න් 2කදී Logout වූ පසුත් (`1,500ms+`) JWT ටෝකනය `200 OK` ලබා දුනි! |
| `HUNCH-02` | Bug Cluster (AI Lock) | `P4-BUG-003` නිවැරදි කළේ `GET`/`POST` routes වලට පමණක්දැයි සැක කර සහෝදර `DELETE /student/ai/conversations/:id` පරීක්ෂා කිරීම. | **Confirmed Bug (`P4-NEW-010`):** අනෙක් AI routes 5ම `403` දෙද්දී `DELETE /conversations/:id` Active MCQ අතරතුර `200 OK` දුනි! |
| `HUNCH-03` | Bug Cluster (Assignments) | `P4-BUG-004` (`unpublish`/`delete`) නිවැරදි කර තිබූ බැවින්, ලකුණු දුන් පසු `PUT {maxMark}` සහ `DELETE /teacher/topics/:id` මගින් එම ආරක්ෂාව මඟහැරිය හැකිදැයි පරීක්ෂා කිරීම. | **Confirmed Bugs (`P4-NEW-004` & `P4-NEW-009`):** `DELETE /topics/:id` මගින් GRADED පැවරුම cascade-delete වී `404` විය; `PUT {maxMark}` `200 OK` වී stale `%` ඉතිරි කළේය! |
| `HUNCH-04` | Intuition (Admin Self-Guard) | Admin self-deactivation `403 PROTECTED_ACCOUNT` වූ බැවින්, `PUT /admin/users/:id` හරහා Admin **ස්වයං-පහත හෙළීම (`role: "STUDENT"`)** අවහිර කර ඇත්දැයි පරීක්ෂා කිරීම. | **Confirmed Critical Bug (`P4-NEW-003`):** `usr_admin_01` ස්වයංව `STUDENT` බවට පහත හෙළී (`200 OK`) තම සැසිය අවලංගු කර ගත්තේය (`401 TOKEN_REVOKED`)! |
| `HUNCH-05` | Intuition (Disk Cleanup) | `DELETE /teacher/materials/:id` `200 OK` දුන්නද, භෞතික `apps/api/storage` ගොනු ගණන අඩු වේදැයි මැනීම. | **Confirmed High Bug (`P4-NEW-006`):** `60/60` (`REP-B`) සහ `69 MB` (`LOAD-FILE`) මකන ලද ගොනු තැටියෙන් කිසිදා මැකුණේ නැත! |
| `HUNCH-06` | Intuition (Headers & CORS) | ප්‍රතිචාර ශීර්ෂවල `X-Powered-By: Express` දුටු බැවින් CORS සහ headers පරීක්ෂා කිරීම. | **Confirmed Low Bug (`P4-NEW-014`):** `X-Powered-By: Express` පිටවේ; කෙසේ වෙතත් `Origin: https://evil.example.com` දැන් නිවැරදිව `403 CORS_BLOCKED` දෙයි (පෙර `BUG-008` නිවැරදි කර ඇත). |
| `HUNCH-07` | Bug Cluster (Teacher BOLA) | පවරා නොමැති ගුරුවරයා (`p4b_tb_`) හට `/teacher/performance` සහ `/export-pdf` `200 OK` දුන් නිසා දත්ත කාන්දු වේදැයි payload විග්‍රහ කිරීම. | **Disproven Hunch (Safe):** Payload හි `topics: []`, `academicGroups: []` (හිස්) සහ PDF හි Physics/Alpha දත්ත කිසිවක් නැත; `/teacher/examinations` නිවැරදිව `403 FORBIDDEN` දෙයි. |
| `HUNCH-08` | Intuition (FD Retention) | පෙර Phase 04 හි සටහන් කළ burst පසු `+93` handles (`P4-BUG-007`) සැබෑ කාන්දුවක්ද නැතහොත් `keepAliveTimeout (65s)` ද යන්න තත්පර 70 නිෂ්ක්‍රීය කාලයකින් පරීක්ෂා කිරීම. | **Disproven Hunch (Not a Leak):** FDs `142 → 22` සහ PG Pool `18 → 1` ලෙස හරියටම ආරම්භක අගයට නැවත පැමිණියේය! |
| `RETEST-P3` | Beyond-Limit Retest | Phase 03 නිවැරදි කිරීම් නැවත පරීක්ෂා කිරීම (`awardedMark:null`, `49.99%`, `1800/3000` dates, `search=` filter, `total` pagination). | **Pass:** `gNull=400`, `49.99%` නිවැරදියි, `badDate=400`, `?search=ui_student_myd6dska` → `count=1`, `reportedTotal=445`. |

---

## 7. තහවුරු වූ තත්ත්ව, සමගාමීත්ව සහ ප්‍රත්‍යස්ථතා දෝෂ ලේඛනය (Confirmed State, Concurrency & Resilience Bug Register)

*(සෘජුවම සජීවී පද්ධතිය මත ප්‍රතිනිෂ්පාදනය කර සාක්ෂි සහිතව තහවුරු කළ දෝෂ 14 පමණක් පහත ඇතුළත් වේ.)*

| Bug ID | මාතෘකාව (Title) | 5-Rule Link | ක්‍රමවේදය (Technique) | බරපතළකම (Severity) | නැවත නිෂ්පාදන පියවර / විධානය (Deterministic Repro) | ග්‍රහණය කළ සාක්ෂිය (Captured Evidence) | නිර්දේශිත විසඳුම |
| :--- | :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| **P4-NEW-001** | `POST /api/v1/student/reports/release` සෑම වලංගු ඉල්ලීමකදීම `HTTP 500` PostgreSQL `42P08` ලෙස බිඳවැටේ | R1, R2, R4 | State Transition (`ST-13`, `ST-14`) | **Critical** | Admin JWT සමඟ `POST /api/v1/student/reports/release` වෙත `{"academicTermId":"term_1_2026","academicGroupId":"grp_10a"}` (හෝ `academicTermId` පමණක්) යවන්න. | `HTTP 500`: `{"success":false,"error":{"code":"42P08","message":"inconsistent types deduced for parameter $7"}}` (අවස්ථා 4/4 බිඳවැටුණි; වාර්තා නිකුත් කිරීම හා `US-050`/`US-061` lock ක්‍රියා නොකරයි). | `studentAnalytics` report-release SQL query හි `$7` පරාමිතියට පැහැදිලි PostgreSQL type cast (උදා: `$7::varchar` / `$7::numeric`) යොදා integration test එක් කරන්න. |
| **P4-NEW-002** | සමගාමී Cold-Cache `POST /auth/logout` තරඟ දෝෂය නිසා Logout වූ JWT ටෝකනය `200 OK` ලෙස දිගටම වලංගු වේ | R2, R4 | Race Condition (`RACE-09`) | **Critical** | නව Login ටෝකනයක් ගෙන (cold cache), `Promise.all([POST /auth/logout, 15× GET /student/dashboard-overview])` යවා `0ms` සහ `1,500ms` පසු `GET /student/dashboard-overview` යවන්න. | වට 3න් 2කදී: `logout=200, inFlight200=15, post0ms=200, post1500ms=200` (අවලංගු කළ සැසිය නැවත L1 cache වී සක්‍රීය විය!). | `logout` තුළද `userDeactivation` මෙන් DB commit පසුව session revocation timestamp/version (`tokenRevoked` tombstone) cache හි සටහන් කර in-flight reads මගින් පැරණි සැසිය නැවත cache වීම වළක්වන්න. |
| **P4-NEW-003** | `PUT /api/v1/admin/users/:id` මගින් පරිපාලකයෙකුට තමන්වම `STUDENT` බවට ස්වයං-පහත හෙළිය හැක (`US-009` උල්ලංඝනය) | R2, R4 | Hunch / Bug Cluster (`HUNCH-04`) | **Critical** | `admin@lpf.lk` (`usr_admin_01`) ටෝකනයෙන් `PUT /api/v1/admin/users/usr_admin_01` වෙත `{"firstName":"System","lastName":"Admin","email":"admin@lpf.lk","role":"STUDENT"}` යවන්න. | `selfDemote: HTTP 200 OK` → ඊළඟ ඉල්ලීම `401:TOKEN_REVOKED` (පරිපාලකයා තමන්වම පද්ධතියෙන් පිටමං කර ගනී). | `updateUser` තුළ `actorId === targetUserId && newRole !== 'ADMIN'` හෝ අවසාන සක්‍රීය `ADMIN` ඉවත් කිරීම `403 PROTECTED_ACCOUNT` / `409` ලෙස අවහිර කරන්න. |
| **P4-NEW-004** | `DELETE /teacher/topics/:id` මගින් GRADED පැවරුම් සහ ශිෂ්‍ය ප්‍රගති දත්ත cascade-delete වී `409` ආරක්ෂාව මඟහරියි | R2, R4 | Random / Cluster (`ST-19`, `HUNCH-03`) | **Critical** | 1. Topic එකක් යටතේ Essay පැවරුමක් සාදා ශිෂ්‍යයා submit කර ගුරුවරයා ලකුණු දෙන්න (`GRADED`). 2. `DELETE /api/v1/teacher/topics/:topicId` කැඳවන්න. | `delRefTopic=200 OK`; පසුව `GET /teacher/assignments/:essayId` → **`404 NOT_FOUND`**; `GET /student/performance` හි topic evidence මැකී ගියේය. | `deleteTopic` තුළ එම Topic එකට සම්බන්ධ `assignments` හෝ `mcq_questions` හෝ `submissions` ඇත්නම් `409 TOPIC_IN_USE` ලෙස අවහිර කරන්න (`ON DELETE CASCADE` වෙනුවට `RESTRICT`). |
| **P4-NEW-005** | `PUT /admin/parent-student-links/:parentId` ව්‍යාජ `200 OK` ලබා දෙන අතර ඉවත් කළ දරුවා Unlink නොකරයි (`US-013`) | R1, R2 | Least Common (`ST-15`) | **High** | දරුවන් 2ක් (`s1`, `s2`) සම්බන්ධ දෙමාපියෙකුට `PUT /api/v1/admin/parent-student-links/:parentId` වෙත `{"studentIds":["s1"]}` යවා `GET /parent/children/s2/dashboard` කැඳවන්න. | `PUT` → `200 OK ("Parent relationship updated successfully.")`, නමුත් `linkedStudents` තවමත් `[s1, s2]` (`2 Children OK`) සහ `c2Dash=200 OK`, `c2Att=200 OK`! | `updateParentStudentLink` හි `studentIds` ලැයිස්තුව අනුව ඉවත් කළ දරුවන් `DELETE` කිරීම (full reconciliation) හෝ වලංගු නොවන payload `400` ප්‍රතික්ෂේප කිරීම සිදු කරන්න. |
| **P4-NEW-006** | `DELETE /teacher/materials/:id` සහ අතරමඟ නැවැත්වූ uploads මගින් භෞතික තැටියේ 100% ගොනු කාන්දු වේ | R2, R4 | Repetition Leak & Stress (`REP-B`, `LOAD-FILE`, `STRESS-03`) | **High** | `POST /teacher/materials` මගින් ගොනු උඩුගත කර `DELETE /teacher/materials/:id` කැඳවා `apps/api/storage` පරීක්ෂා කරන්න; `12 MB` uploads `15ms` දී abort කරන්න. | `REP-B`: `60` deleted → `+60` ගොනු තැටියේ ඉතිරි. `LOAD-FILE`: `20×1MB` + `49MB` deleted (`200 OK`) → **`+69 MB` කාන්දුව** (`24→93 MB`). `STRESS-03`: aborted uploads → `+24 MB` ඉතිරි. | `deleteMaterial` DB commit පසු `storageService.deleteFile()` කැඳවන්න; `req.on('aborted')` / `close` මත අසම්පූර්ණ upload ගොනු cleanup කරන්න. |
| **P4-NEW-007** | Gemini LLM අක්‍රිය/වලංගු නොවන විට `500 SERVER_ERROR` සමඟ අභ්‍යන්තර API යතුරු දෝෂය ශිෂ්‍යයාට පෙන්වයි (`US-073`) | R1, R4, R5 | Error+Recovery & Stress (`ST-17`, `STRESS-01`) | **High** | වලංගු නොවන `GEMINI_API_KEY` සමඟ `POST /api/v1/student/ai/conversations/:id/messages` කැඳවන්න. | `HTTP 500`, `code: "SERVER_ERROR"`, `message: "All Gemini models failed. Last error: API key not valid. Please pass a valid API key."` (Combined Soak හිදී 16/16 `500`). | Upstream LLM අසමත් වීම් `HTTP 503 AI_SERVICE_UNAVAILABLE` ලෙස map කර, අභ්‍යන්තර provider පණිවිඩය server logs වලට පමණක් සීමා කරන්න. |
| **P4-NEW-008** | Active MCQ අතරතුර `F5` Reload කළ විට තේරූ පිළිතුරු මැකී Countdown Timer නැවත `30:00` වෙත reset වේ | R1, R4, R5 | Dirty Flag & Dumb User (`UI-02`) | **High** | බ්‍රව්සරයේ `/student/assignments/:id/mcq` හි Q1 තෝරා (`1 of 3`), `F5` reload කරන්න. | `beforeunload` warning නැත; පිළිතුර `0 of 3` වෙත මැකී, timer නැවත `30:00 Remaining` විය (UI පාඨය: `"Your selection is automatically saved as you navigate."`). | තෝරාගත් පිළිතුරු `sessionStorage`/server draft හි සුරකින්න, `beforeunload` අනතුරු ඇඟවීම එක් කරන්න, සහ timer එක server-side `started_at` මත ගණනය කරන්න. |
| **P4-NEW-009** | ශිෂ්‍යයින් ඉදිරිපත් කර/ලකුණු දුන් පසුවත් `PUT /teacher/assignments/:id` මගින් `maxMark` වෙනස් කළ හැක (stale `%`) | R2, R4 | Beyond-Limit Cluster (`ST-10`, `ST-12`) | **High** | ලකුණු `85/100` දුන් Essay (හෝ submitted MCQ) වෙත `PUT /teacher/assignments/:id` `{"maxMark":200}` යවා `GET /student/performance` බලන්න. | `PUT {maxMark:200}` → `200 OK`; නමුත් ශිෂ්‍ය ප්‍රගතිය `42.5%` නොවී `85%` ලෙස stale වී පවතී! | `countSubmissionsForAssignment > 0` විට `maxMark` වෙනස් කිරීම `409 ACTIVE_SUBMISSIONS_EXIST` ලෙස අවහිර කරන්න (හෝ සියලු ප්‍රතිශත transaction තුළ නැවත ගණනය කරන්න). |
| **P4-NEW-010** | Active MCQ AI අගුළු `DELETE /student/ai/conversations/:id` මඟහරියි + `/student/ai-assistant` UI හි Lock Banner නැත | R2, R5 | Cluster + Race + UI (`ST-08`, `RACE-02`, `UI-03`) | **Medium** | 1. Active MCQ අතරතුර `DELETE /student/ai/conversations/:id` කැඳවන්න. 2. බ්‍රව්සරයේ සෘජුවම `/student/ai-assistant` විවෘත කරන්න. | 1. `DELETE` → **`200 OK`** (අනෙක් AI routes 5ම `403`). 2. බ්‍රව්සරයේ `403` console දෝෂ සමඟ `"Online • Socratic Mode"` සහ සක්‍රීය chat box පෙන්වයි. | `ai.routes.ts` router මට්ටමින්ම `assertNoActiveMcqAttempt` middleware යොදන්න; `/student/ai-assistant` හි `403 AI_SUSPENDED_DURING_EXAM` සඳහා පැහැදිලි Lock Banner UI පෙන්වන්න. |
| **P4-NEW-011** | නැවුම් `db:migrate` හි සක්‍රීය වාරයක් නොතේරේ (`409` assignment) සහ `npm run db:seed:large` අර්ධ-විනාශකාරීව බිඳවැටේ (`PG 23502`) | R1, R4 | Startup State (`ST-00`) | **Medium** | 1. හිස් DB මත `npm run db:migrate` කර `POST /teacher/assignments` යවන්න. 2. `npm run db:seed:large` ධාවනය කරන්න. | 1. වාර 3ම `is_current_session:false` → `409 ACADEMIC_TERM_REQUIRED` (`/current-term` = `Term 3 - 2026`). 2. `seed:large` users/groups/terms මැකූ පසු `23502: null value in column "academic_year_id"` ලෙස බිඳවැටේ. | `migrate.ts` හි පෙරනිමි එක් වාරයකට `is_current_session = true` සකසන්න; `seed_large_system.ts` සම්පූර්ණයෙන් transaction තුළ දමා `academic_year_id` සපයන්න. |
| **P4-NEW-012** | Draft පැවරුමක් `PUT {isPublished:true}` මගින් ප්‍රකාශයට පත් කළ විට ශිෂ්‍යයින්ට `ASSIGNMENT` දැනුම්දීම නොයවයි (`US-036`) | R1, R2 | State Transition Output (`ST-07`) | **Medium** | `isPublished: false` ලෙස MCQ සාදා, ප්‍රශ්න එක් කර, `PUT /teacher/assignments/:id {isPublished:true}` කැඳවා ශිෂ්‍ය `/notifications` පරීක්ෂා කරන්න. | සෘජු `POST {isPublished:true}` හිදී `ASSIGNMENT` දැනුම්දීම යවයි; නමුත් `Draft → PUT {isPublished:true}` හිදී **`notif=false` (0 දැනුම්දීම්)**! | `updateAssignment` තුළ `!existing.is_published && updated.is_published` සංක්‍රාන්තියේදී `ASSIGNMENT` දැනුම්දීම යැවීම එක් කරන්න. |
| **P4-NEW-013** | Teacher Create Assignment සහ Admin Institute Profile පිටු වල Unsaved-Changes (Dirty Flag) ආරක්ෂාව නොමැත | R4, R5 | Dirty Document Flag (`UI-04`, `UI-05`) | **Medium** | `/teacher/assignments/create` හෝ `/admin/institute-profile` හි ආදාන වෙනස් කර save නොකර sidebar සබැඳියක් click කරන්න. | කිසිදු confirmation modal හෝ `beforeunload` අනතුරු ඇඟවීමක් නොමැතිව සියලුම නොසුරැකි වෙනස්කම් නිශ්ශබ්දව නැති වේ. | සංස්කරණ පෝරම සඳහා පොදු `useUnsavedChangesGuard(isDirty)` hook (`beforeunload` + route-change confirmation) එක් කරන්න. |
| **P4-NEW-014** | `PATCH /status {}` තවමත් blind toggle වීම, Web CSP `img-src` මගින් `https://lpf.lk/logo.png` අවහිර වීම, `/favicon.ico` `404` සහ `X-Powered-By: Express` | R4, R5 | Retest & Hygiene (`ST-05B`, `UI-06`, `HUNCH-A`) | **Low** | 1. `PATCH /admin/users/:id/status {}` දෙවරක් යවන්න. 2. ඕනෑම වෙබ් පිටුවක browser console & API headers බලන්න. | 1. `false → true` flip වේ. 2. සෑම පිටුවකම CSP violation (`https://lpf.lk/logo.png`) + `404 /favicon.ico`. 3. API header: `X-Powered-By: Express`. | `app.disable('x-powered-by')` යොදන්න; පෙරනිමි logo එක `/logo.jpg` ලෙස හෝ CSP allowlist යාවත්කාලීන කර `/favicon.ico` එක් කරන්න; `{}` toggle ඉවත් කර `isActive` අනිවාර්ය කරන්න. |

---

## 8. Phase 05 (ස්ථිතික සුදු-පෙට්ටි කේත සමාලෝචනය) සඳහා සලකුණු කළ පරීක්ෂණ ඉලක්ක (White-Box Inspection Targets Flagged for Phase 05)

ගතික කළු-පෙට්ටි පරීක්ෂණයෙන් හෙළි වූ රෝග ලක්ෂණ මත පදනම්ව, Phase 05 Static White-Box සමාලෝචනයේදී මූල-හේතු කේත පේළි හඳුනා ගත යුතු ප්‍රමුඛතා ඉලක්ක 8:

1. **Term Report Release SQL Query (`student-analytics` මොඩියුලය — `P4-NEW-001`):** `POST /student/reports/release` හි PostgreSQL `42P08` (`inconsistent types deduced for parameter $7`) දෝෂය ඇති කරන SQL පරාමිති භාවිතය සහ නිකුත් කිරීමෙන් පසු `physical_exam_marks` / `submissions` අගුළු දැමීම (`US-050`, `US-061`) පරීක්ෂා කරන්න.
2. **Auth Logout & Session L1/L2 Cache (`auth` මොඩියුලය + `auth.middleware` — `P4-NEW-002`):** `logout()` හි cache invalidation අනුපිළිවෙළ සහ cold-cache concurrent reads මගින් අවලංගු කළ සැසිය නැවත cache වීමට ඉඩ දෙන TOCTOU කවුළුව පරීක්ෂා කරන්න.
3. **Admin User Governance & Parent-Link Reconciliation (`users` මොඩියුලය — `P4-NEW-003`, `P4-NEW-005`, `P4-NEW-014`):** `updateUser()` හි self-demotion / last-admin ආරක්ෂාව නොමැති වීම, `updateParentStudentLink()` හි `studentIds` මකා දැමීම නොසලකා හැරීම, සහ `toggleUserStatus()` හි `{}` fallback පරීක්ෂා කරන්න.
4. **Curriculum Cascade & Assignment Immutability (`teacher-materials` + `teacher-assignments` — `P4-NEW-004`, `P4-NEW-009`, `P4-NEW-012`):** `deleteTopic()` හි `ON DELETE CASCADE` බලපෑම, `updateAssignment()` හි `maxMark` වෙනස් කිරීමේ ආරක්ෂාව නොමැති වීම, සහ `Draft → Published` සංක්‍රාන්තියේ notification dispatch මඟහැරීම පරීක්ෂා කරන්න.
5. **Physical File Deletion & Multipart Abort Cleanup (`teacher-materials` + `storage.service` + `multipartUpload.middleware` — `P4-NEW-006`):** `deleteMaterial()` හි තැටි ගොනු මැකීම කැඳවීම මඟහැරී ඇත්ද සහ client disconnect (`aborted`) මත තාවකාලික/වැඩිපුර ගොනු rollback නොවීම පරීක්ෂා කරන්න.
6. **AI Exam-Lock Middleware, LLM Error Mapping & Frontend Lock UI (`ai` මොඩියුලය + `gemini.service` + `/student/ai-assistant` — `P4-NEW-007`, `P4-NEW-010`):** `DELETE /conversations/:id` හි `assertNoActiveMcqAttempt` මඟහැරීම, Gemini error එක `500` ලෙස කාන්දු වීම, සහ frontend AI පිටුවේ `403` error handling පරීක්ෂා කරන්න.
7. **Frontend MCQ Persistence, Timer & Dirty-Form Guards (`/student/assignments/[id]/mcq`, `/teacher/assignments/create`, `/admin/institute-profile` — `P4-NEW-008`, `P4-NEW-013`):** MCQ පිළිතුරු/timer state persistence නොමැති වීම සහ authoring පිටු වල `isDirty` / `beforeunload` ආරක්ෂාව නොමැති වීම පරීක්ෂා කරන්න.
8. **Migration/Seed Consistency & HTTP/CSP Headers (`migrate.ts`, `seed_large_system.ts`, `server.ts`, `next.config.ts` — `P4-NEW-011`, `P4-NEW-014`):** `seed_large_system.ts` හි `academic_year_id` අඩුව, `migrate.ts` හි `is_current_session`, `X-Powered-By: Express`, සහ Next.js CSP `img-src` සැකසුම පරීක්ෂා කරන්න.
