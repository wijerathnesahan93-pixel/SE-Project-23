# Phase 03: Dynamic Black-Box Testing (Part A) — Data Domain Testing
*(Ron Patton, "Software Testing" — Part II, Chapter 5: Testing the Software with Blinders On)*

**පරීක්ෂා කළ පද්ධතිය:** LPF IntelliLearn (`SE-Project-23`)
**පරීක්ෂණ ක්‍රමවේදය:** Strict Dynamic Black-Box Testing (සජීවීව ක්‍රියාත්මක වන Frontend, Backend API සහ PostgreSQL පද්ධතියට පිටතින්ම inputs යවා outputs නිරීක්ෂණය කරන ලදී; source code කියවා පරීක්ෂණ මඟහැරීමක් හෝ සාධාරණීකරණය කිරීමක් සිදු නොකළේය).
**කිසිදු Source Code File එකක් වෙනස් කර නොමැත.**

---

## 1. විධායක සාරාංශය (Executive Data-Testing Summary)

### 1.1 පරීක්ෂණ පරිසරය (Test Environment)
- **Frontend Web URL:** `http://localhost:3000` (`GET /login` → `200 OK`, proxy `POST /api/v1/auth/login` → `200 OK`)
- **Backend REST API Base URL:** `http://localhost:4000/api/v1` (`GET /api/v1/health` → `200 OK`, `database: "connected"`)
- **Database:** Local PostgreSQL (`127.0.0.1:5432`) — Active Year: `Academic Year 2027`, Cohort: `Year 10-A (OL)` (`grp_f8ad9bc0fd8a4ae4`), Subject: `Cambridge O Level Physics` (`sbj_caie_5054`)
- **භාවිතා කළ ගිණුම්:** `admin@lpf.lk` (`ADMIN`) සහ පරීක්ෂණය සඳහා තාවකාලිකව සාදන ලද භූමිකා 4ක QA ගිණුම් (`TEACHER`, `TEACHER-Zero`, `STUDENT`, `STUDENT-Zero`, `PARENT`, `PARENT-Zero`). පරීක්ෂණය අවසානයේ සියලුම තාවකාලික assignments, materials, users පිරිසිදු/deactivate කරන ලදී.

### 1.2 සමස්ත ප්‍රතිඵල සංඛ්‍යාන
- **Stage 3 (Test-to-Pass Baseline):** මුළු පරීක්ෂණ **33** (මූලික run එකේ `T2P-03a` enrollment payload එකට `email` අවශ්‍ය වූ අතර, එය නිවැරදිව ලබා දුන් පසු සියලුම happy-path flows pass විය; කෙසේ වෙතත් `GET /student/reports/pdf` unreleased report PDF එකක් නිකුත් කිරීම තහවුරු වූ බග් එකක් ලෙස සටහන් විය).
- **Stages 4–7 (Boundary, Sub-Boundary, Default/Null/Zero, Garbage):** මුළු පරීක්ෂණ **105** → **Pass: 95**, **Fail / Anomalies: 10+** (සමස්තයක් ලෙස තහවුරු වූ සජීවී දෝෂ **12 — `P3-BUG-001` සිට `P3-BUG-012`**).

### 1.3 ප්‍රධානම අධි-අවදානම් දෝෂ 5 (Top 5 Live Data Bugs)
1. **`P3-BUG-001` (Critical — Boundary Misclassification):** Topic Performance ගණනයේදී `49.5%` සහ `49.99%` ලකුණු **`50%` ("Good")** ලෙසත්, `74.5%` සහ `74.99%` ලකුණු **`75%` ("Very Good")** ලෙසත් වැරදි ලෙස වර්ගීකරණය වේ (US-056 `< 50%` = Weak, `< 75%` = Good නීතිය කඩවේ).
2. **`P3-BUG-002` (Critical — `null` ලකුණ `0` බවට පත්වීම):** `POST /teacher/assignments/:id/grade` වෙත `awardedMark: null` යැවූ විට reject නොවී **`HTTP 200 OK` සමඟ ලකුණ `0%` බවට overwrite වේ**.
3. **`P3-BUG-003` (High — Graded Essay නැවත Submit කළ හැකි වීම):** ගුරුවරයා දැනටමත් ලකුණු දුන් (GRADED) Essay පැවරුමකට ශිෂ්‍යයාට නැවත `essay-submit` (`attemptNumber: 2`) කළ හැකිය (`US-046` උල්ලංඝනය).
4. **`P3-BUG-004` (High — Release නොකළ Term Report PDF Download වීම):** කිසිදු පන්තියකට enroll නොවූ, report release නොවූ `studentZero` ශිෂ්‍යයාටද `GET /student/reports/pdf` මගින් `200 OK` PDF ගොනුවක් ලැබේ (`US-086` උල්ලංඝනය).
5. **`P3-BUG-005` / `P3-BUG-006` / `P3-BUG-007` (High — HTTP 500 Crashes & Path Leak):** අකුරු `256` ක filename (`HTTP 500 ENOENT` + Windows `D:\LMS-SE PROJECT\...` server path leak), අකුරු `256` ක assignment title (`HTTP 500 PG 22001`), සහ `0x00` Null Byte (`HTTP 500 PG 22021`).

---

## 2. Equivalence Partition & Boundary Design Matrix

| Module / Endpoint | Input / Output Domain | Valid Normal | Valid Boundary | Invalid Boundary | Sub-Boundary (`2^n` / ASCII / Unicode) | Default / Empty / Null / Zero | Garbage / Invalid | Alternate Input Paths |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth** (`/auth/login`, `/auth/reset-password`) | Email, Password, 6-digit OTP | `admin@lpf.lk`, `Admin@123`, `123456` | Password `8` & `128` chars; OTP `6` digits | Password `7`, `129`, `2000`; OTP `5`, `7` digits | ASCII `@`, `[`, `{`; Unicode | `{}`, `""`, `"   "`, `null` | `email: 12345`, `password: true`, `{bad json`, `text/plain` | Direct API `:4000` vs Web Proxy `:3000/api/v1` |
| **Users** (`/admin/users`) | Email, Name, Role, Password, Pagination | `qa@lpf.lk`, `QA Student`, `page=1&limit=20` | `page=1`, `limit=1..500`, pw `8` | `page=-1, 0`, `limit=-5, 0, 10000`, pw `7, 129, 2000` | `2^16` (`65536`), `2^31` (`2147483648`), Sinhala+Emoji (`සහන් පෙරේරා 🎯`) | `firstName="   "`, `limit=0` | `user@`, `@domain.com`, `user@@a.com`, SQLi `?search='; DROP...` | UI modal vs REST API |
| **Academic Terms** (`/admin/academic-years/:id/terms`) | `startDate`, `endDate`, `name` | `2027-01-05` to `2027-04-10` | `startDate < endDate` | `start > end` (`2027-06-01` > `2027-05-01`), `start == end` | Leap/invalid dates | Missing dates, `""` | `2026-02-30`, `"not-a-date"` | Date picker vs manual ISO JSON |
| **Learning Materials** (`/teacher/materials`) | File size, Batch count, Extension, Filename | 1 PDF (`<50MB`), `.pdf` | `20` files, `50 MB` (`52,428,800 B`), `255`-char filename | `21` files, `52,428,801 B`, `0` files, `.exe` | `254`/`255`/`256` filename, OS chars `\ / : * ? " < > \|` | `files: []`, empty `base64Data: ""` | `.txt` disguised as `.png`, `.exe` as `.pdf` | Multipart form-data vs JSON base64 |
| **Assignments & MCQ** (`/teacher/assignments`, `/questions`, `/mcq-submit`) | Title, `maxMark`, Deadline, Questions, Options | 4-option MCQ, `maxMark=100`, future deadline | `maxMark=1..999.99`, `1` question, `A/B/C/D` | `maxMark=-1, 0, 1000, 999999`, `0`-question published MCQ, past deadline | Title `254`/`255`/`256`, Null byte `\x00`, `16` questions | `title="   "`, `questions: []`, `answers: {}` | `correctOption="E"`, XSS `<script>alert(1)</script>` | Draft → Publish vs Direct Publish |
| **Essay Grading & Topic Analytics** (`/grade`, `/student/performance`) | `awardedMark`, Normalized %, Diagnostic Tier | `80/100` (`Very Good`), Calculus `40,60,40,70` (`52.5%`) | `0`, `0.5`, `49.99`, `50`, `74.99`, `75`, `100` | `-1`, `-0.01`, `100.01`, `101` | Sinhala/Tamil+Emoji feedback, `49.4`/`49.5`, `74.4`/`74.5` | `awardedMark: null`, 0-assignment student | `awardedMark="NaN"`, `feedback=["bad"]`, mass-assign `awardedMark=100` on student submit | Teacher UI form vs REST API |
| **Physical Marks** (`/teacher/marks/physical`) | `mark` (`0..maxMark`) | `75` | `0`, `74.5`, `100` | `-1`, `101` | ASCII `/` (47), `:` (58), `"12abc345"`, `"5,000"` | 0-assigned teacher probing cohort | Non-numeric strings | Marks table vs REST API |
| **Attendance** (`/admin/attendance/mark`, `/webhooks/attendance`) | `date`, `status`, `source` | Today (`Asia/Colombo`), `PRESENT`, `QR_WEBCAM` | Term start/end dates | `2026-02-30`, `"not-a-date"` | Years `1800-01-01`, `3000-01-01` | 0-attendance student (`No Data`) | Retired `/api/v1/webhooks/attendance` | QR webcam vs Manual modal vs API |
| **AI Assistant & Reports** (`/student/ai/...`, `/student/reports/pdf`) | `prompt`, Active MCQ state, Report release status | English/Singlish prompt outside MCQ | `1..4000` chars | `4001` chars, prompt during active MCQ | `4001` chars, Sinhala/Singlish prompt | `prompt="   \t\n  "`, 0-enrolled student PDF | Prompt injection | Chat input Enter vs Send button vs API |

---

## 3. Stage 3 — Test-to-Pass Baseline Results (පළමුව ක්‍රියාත්මක කළ මූලික පරීක්ෂණ)

| Test ID | භූමිකාව සහ ක්‍රියාවලිය (Role & Flow) | Input Summary | Expected Spec Result | Actual Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `T2P-01a` | Admin Login (`:4000`) | `admin@lpf.lk` + valid password | `200 OK` + JWT + `role=ADMIN` | `200 OK`, `role=ADMIN` | **Pass** |
| `T2P-01b` | Admin Login via Web Proxy (`:3000`, Alt Path) | `POST http://localhost:3000/api/v1/auth/login` | `200 OK` (API direct සමඟ සමාන ප්‍රතිඵලය) | `200 OK`, `success=true` | **Pass** |
| `T2P-01c` | Session Profile (`GET /auth/me`) | Admin Bearer JWT | `200 OK` + `admin@lpf.lk` | `200 OK`, `email=admin@lpf.lk` | **Pass** |
| `T2P-02` | Admin User Provisioning + Login (All 4 Roles × 6 QA users) | Valid Teacher, Student, Parent + Zero-state accounts | `201 Created` + `200 Login` | සියලුම ගිණුම් 6ම `201` + `200` | **Pass** |
| `T2P-03a` | Cohort Enrollment (`POST /admin/classes/:id/enrol`) | `studentId` + `email` + name | `201 Created` | `201` (`email` නොමැතිව `studentId` පමණක් දුන් විට `400` ආවේය; `email` සමඟ `201` Pass) | **Pass** |
| `T2P-03b` | Subject Enrollment (`PUT /admin/classes/:id/students/subjects`) | `addSubjectIds: [sbj_caie_5054]` | `200 OK` | `200 OK`, enrolled updated | **Pass** |
| `T2P-03c` | Teacher Assignment (`POST /admin/subjects/:id/assign-teacher`) | QA Teacher → Physics + Cohort | `200 OK` | `200 OK` | **Pass** |
| `T2P-03d` | Parent–Student Linking (`POST /admin/parent-student-links`) | QA Parent → QA Student | `201 Created` | `201 Created` | **Pass** |
| `T2P-04a/b` | Teacher PDF Material Upload & Student Retrieval | 1 valid PDF `<50MB` under Topic/Subtopic | `201 Created` + Student `200 OK` | `201` (`mat_791f...`) + Student `200 OK` | **Pass** |
| `T2P-05a/b/c` | Create & Publish 4-option MCQ + Essay Assignment | 4 valid MCQs + Essay `maxMark=100` | `201` / `200` published | MCQ `201`/`200`, Essay `201` | **Pass** |
| `T2P-06a/b` | Student Opens MCQ → Active MCQ AI Lockout (`US-070`) | Open MCQ, then `POST /student/ai/.../messages` | `200` (4 Qs) + AI blocked `403 AI_SUSPENDED_DURING_EXAM` | `200` (4 Qs) + AI **`403 AI_SUSPENDED_DURING_EXAM`** | **Pass** |
| `T2P-06c/d` | Student Submits MCQ (`3/4`) → AI Unlocks | 3/4 correct answers + follow-up AI prompt | `200` (`score=3, pct=75, Very Good`) + AI `200` | `200` (`score=3, pct=75, Very Good`) + AI `200 OK` | **Pass** |
| `T2P-07a/b` | Student Valid Essay Upload + Teacher Grades `80/100` | Valid PDF + `awardedMark=80` | `200` submitted + `200` graded `80%` | `200` (`attemptNumber=1`) + `200` (`percentage=80`) | **Pass** |
| `T2P-07c` | Teacher Enters Physical Term Exam Mark | `mark=75` | `200 OK`, `savedCount=1` | `200 OK`, `savedCount=1` | **Pass** |
| `T2P-08a/b/c` | Attendance Mark, Student Performance, Parent Dashboard | `PRESENT` via `QR_WEBCAM`, read APIs | `200 OK` | සියල්ල `200 OK` | **Pass** |
| `T2P-08d` | Student Unreleased PDF Report (`GET /student/reports/pdf`) | Unenrolled `studentZero` with 0 released reports | **`404` / `403`** (`US-086`: unreleased PDF not downloadable) | **`200 OK` `application/pdf` (2,720 bytes)** (AI excluded, නමුත් release නොවූ report එක download විය!) | **Fail (`P3-BUG-004`)** |
| `T2P-09a–f` | Specified Error Messages (Wrong PW, No Auth, Cross-Role, Unlinked Parent, `.exe`, Retired RFID webhook) | Specified negative inputs | `401`, `401`, `403`, `403`, `400`, `404` | සියල්ල නිවැරදි HTTP codes & පැහැදිලි error messages (`401`, `401`, `403`, `403`, `400 INVALID_FILE_TYPE`, `404 ROUTE_NOT_FOUND`) | **Pass** |

---

## 4. Stages 4–7 — Data-Testing Execution Log (ප්‍රධාන පරීක්ෂණ සටහන)

*(මුළු පරීක්ෂණ 105ම සජීවීව ක්‍රියාත්මක වූ අතර පහත දැක්වෙන්නේ සියලුම Fail වූ අවස්ථා සහ ප්‍රධාන Boundary / Sub-Boundary / Default-Null / Garbage සාක්ෂි වේ.)*

| Test ID | Technique | Target Field / API | Exact Input Payload | Expected Behavior | Actual Observed Output | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `BVA-TP-0` / `49` / `49.4` | Boundary | `GET /student/performance` | Graded Essays `0%`, `49%`, `49.4%` | `Weak` (`<50%`) | `pct=0, 49, 49` → `Weak` | **Pass** |
| `BVA-TP-49.5` | Boundary | `GET /student/performance` | Graded Essay `49.5/100` (`49.5%`) | **`Weak`** (`< 50.0%`) | `HTTP 200` → **`pct=50`, `tier=Good`** | **Fail (`P3-BUG-001`)** |
| `BVA-TP-49.99` | Boundary | `GET /student/performance` | Graded Essay `49.99/100` (`49.99%`) | **`Weak`** (`< 50.0%`) | `HTTP 200` → **`pct=50`, `tier=Good`** | **Fail (`P3-BUG-001`)** |
| `BVA-TP-50` / `50.01` / `74` / `74.4` | Boundary | `GET /student/performance` | `50%`, `50.01%`, `74%`, `74.4%` | `Good` (`50%–<75%`) | `pct=50, 50, 74, 74` → `Good` | **Pass** |
| `BVA-TP-74.5` | Boundary | `GET /student/performance` | Graded Essay `74.5/100` (`74.5%`) | **`Good`** (`< 75.0%`) | `HTTP 200` → **`pct=75`, `tier=Very Good`** | **Fail (`P3-BUG-001`)** |
| `BVA-TP-74.99` | Boundary | `GET /student/performance` | Graded Essay `74.99/100` (`74.99%`) | **`Good`** (`< 75.0%`) | `HTTP 200` → **`pct=75`, `tier=Very Good`** | **Fail (`P3-BUG-001`)** |
| `BVA-TP-75` / `75.01` / `100` | Boundary | `GET /student/performance` | `75%`, `75.01%`, `100%` | `Very Good` (`>=75%`) | `pct=75, 75, 100` → `Very Good` | **Pass** |
| `BVA-TP-CALC` | Boundary | `GET /student/performance` | Calculus `40%, 60%, 40%, 70%` | `52.5%` (`Good`) | `HTTP 200` → `pct=53`, `tier=Good` *(rounded display)* | **Pass** |
| `BVA-EM-neg1..101` | Boundary | `POST /teacher/assignments/:id/grade` | `awardedMark = -1, -0.01, 0, 0.5, 99, 100, 100.01, 101` | `<0` & `>100` → `400`; `0..100` → `200` | `-1, -0.01, 100.01, 101` → `400`; `0..100` → `200` | **Pass** |
| `BVA-MM-neg1..999999` | Boundary | `POST /teacher/assignments` | `maxMark = -1, 0, 1, 1000, 999999` | `<=0` & `>999.99` → `400`; `1` → `201` | `-1, 0, 1000, 999999` → `400` (`Maximum mark cannot exceed 999.99`); `1` → `201` | **Pass** *(DB limit 999.99 cleanly enforced)* |
| `BVA-MCQ-0Q-PUB` | Boundary | `POST /teacher/assignments` | `assignmentType="MCQ", isPublished=true` (0 questions) | `400` (ප්‍රශ්න 0ක MCQ publish නොවිය යුතුය) | **`HTTP 201 Created`** (`isPublished: true`, 0 questions!) | **Fail (`P3-BUG-009`)** |
| `BVA-PHYS-neg1..101` | Boundary | `POST /teacher/marks/physical` | `mark = -1, 0, 74.5, 100, 101` | `-1, 101` → `400`; `0, 74.5, 100` → `200` | `-1, 101` → `400`; `0, 74.5, 100` → `200` | **Pass** |
| `BVA-BATCH-20` / `21` | Boundary | `POST /teacher/materials` | Multipart `20` PDFs vs `21` PDFs | `20` → `201`; `21` → `400 TOO_MANY_FILES` | `20` → `201`; `21` → `400 TOO_MANY_FILES` | **Pass** |
| `BVA-SIZE-50MB+1` / `0B` | Boundary | `/teacher/materials` & `/essay-submit` | `52,428,801 B` & `0 B` empty base64 | `400 FILE_TOO_LARGE` / `FILE_PAYLOAD_REQUIRED` | `400 FILE_TOO_LARGE` & `400 FILE_PAYLOAD_REQUIRED` | **Pass** |
| `BVA-FN-256` | Sub-Boundary | `POST /teacher/materials` | `fileName = 'a'.repeat(252) + '.pdf'` (`256` chars) | `400` හෝ safely truncated (`NO 500!`) | **`HTTP 500 ENOENT: no such file or directory, open 'D:\LMS-SE PROJECT\apps\api\storage\...'`** | **Fail (`P3-BUG-005`)** |
| `BVA-TERM-INV` / `SAME` | Boundary | `POST /admin/academic-years/:id/terms` | `2027-06-01` → `2027-05-01` & `start==end` | `400` Rejected | `400 VALIDATION_ERROR: Term start date must be earlier than end date.` | **Pass** |
| `BVA-DL-CREATEPAST` | Boundary | `POST /teacher/assignments` | `deadline = yesterday`, `isPublished = true` | `400` හෝ warning (expired assignment publish නොවීම) | **`HTTP 201 Created`** (already-expired assignment published!) | **Fail (`P3-BUG-011`)** |
| `BVA-DL-LATESUB` | Boundary | `POST /student/assignments/:id/essay-submit` | Submit to expired assignment | `400 DEADLINE_EXPIRED` | `400 DEADLINE_EXPIRED` | **Pass** |
| `BVA-PAG-*` (7 cases) | Boundary | `GET /admin/users` | `page=-1, 0, 99999, abc`; `limit=-5, 0, 10000, xyz` | `400` (NO `500`) | සියල්ල `400 VALIDATION_ERROR` (e.g. `<=500`) | **Pass** |
| `BVA-PW-pw7` / `pw8` | Boundary | `POST /admin/users` | Password `7` chars vs `8` chars | `7` → `400`; `8` → `201` | `7` → `400`; `8` → `201` | **Pass** |
| `BVA-PW-pw129` / `pw2000` | Boundary | `POST /admin/users` | Password `129` chars & `2,000` chars | `400` (`US-004`/`008`: max `128` chars) | **`HTTP 201 Created`** (unbounded password accepted!) | **Fail (`P3-BUG-008`)** |
| `BVA-OTP-*` (4 cases) | Boundary | `POST /auth/reset-password` | `"12345"`, `"1234567"`, `"abcdef"`, `""` | `400 VALIDATION_ERROR` | සියල්ල `400 Verification code must be a 6-digit number.` | **Pass** |
| `SUB-2N-TITLE-254` / `255` | Sub-Boundary | `POST /teacher/assignments` | `title` length `254` & `255` | `201 Created` | `201 Created` | **Pass** |
| `SUB-2N-TITLE-256` | Sub-Boundary | `POST /teacher/assignments` | `title` length `256` (`2^8`) | `400 VALIDATION_ERROR` (NO `500`!) | **`HTTP 500 22001: value too long for type character varying(255)`** | **Fail (`P3-BUG-006`)** |
| `SUB-2N-AI4001` | Sub-Boundary | `POST /student/ai/.../messages` | `prompt` length `4001` | `400 PROMPT_TOO_LONG` | `400 VALIDATION_ERROR` (`exceeds 4000 characters`) | **Pass** |
| `SUB-ASCII-MARK-*` (4 cases) | Sub-Boundary | `POST /teacher/marks/physical` | `"/"`, `":"`, `"12abc345"`, `"5,000"` | `400` (no silent truncation) | සියල්ල `400 expected number, received NaN` | **Pass** |
| `SUB-ASCII-NULLBYTE` | Sub-Boundary | `POST /teacher/assignments` | `title = "Null\u0000Byte"` (`0x00`) | `400` Rejected (NO `500`!) | **`HTTP 500 22021: invalid byte sequence for encoding "UTF8": 0x00`** | **Fail (`P3-BUG-007`)** |
| `SUB-UNI-USER` / `FEEDBACK` | Sub-Boundary | `/admin/users` & `/grade` | `සහන් පෙරේරා 🎯`, `ඉතා හොඳයි! தமிழ் சோதனை` | Stored cleanly (`201`/`200`) | `201` & `200` (UTF-8 preserved cleanly) | **Pass** |
| `DEF-WS-*` (3 cases) | Default/Null | Assignments, AI, Users | `"     "`, `"   \t\n  "` | `400 VALIDATION_ERROR` | සියල්ල `400` | **Pass** |
| `DEF-NULL-GRADE` | Default/Null | `POST /teacher/assignments/:id/grade` | `{"submissionId":"sub_...","awardedMark":null,"feedback":null}` | **`400 VALIDATION_ERROR`** | **`HTTP 200 OK` (`awardedMark: 0, percentage: 0` ලෙස ලකුණ overwrite විය!)** | **Fail (`P3-BUG-002`)** |
| `DEF-ZERO-*` (10 cases) | Default/Null | All Zero-State Student/Parent/Teacher endpoints | 0-record accounts + 0-assigned teacher probing cohort | `200` (zero `NaN`/`Infinity`) & `403` on probe | සියලුම 10ම Pass (`200` clean empty states + `403` on probe) | **Pass** |
| `GARB-FILE-EXEPDF` / `TXTPNG` | Garbage | `/essay-submit` & `/teacher/materials` | `MZ...` renamed `.pdf`; text renamed `.png` | `400 INVALID_FILE_SIGNATURE` | `400 INVALID_FILE_SIGNATURE` | **Pass** |
| `GARB-DATE-ATT-yr1800` / `yr3000` | Garbage | `POST /admin/attendance/mark` | `date="1800-01-01"` & `date="3000-01-01"` | `400` (අසම්භාව්‍ය වර්ෂ reject වීම) | **`HTTP 200 OK`** (1800 සහ 3000 වර්ෂ database එකේ save විය!) | **Fail (`P3-BUG-010`)** |
| `GARB-MASSASSIGN` | Garbage | `POST /student/assignments/:id/essay-submit` | Extra `awardedMark:100, status:"GRADED", role:"ADMIN"` on ALREADY GRADED essay | Extra fields stripped **AND** resubmission blocked after grading | Extra fields stripped — **නමුත් දැනටමත් GRADED essay එකට `attemptNumber: 2` resubmit විය (`HTTP 200`)!** | **Fail (`P3-BUG-003`)** |
| `GARB-SYNTAX-JSON` | Garbage | `POST /auth/login` | `{bad json syntax` | `400 INVALID_JSON` clear message | `400` — නමුත් `code: "SERVER_ERROR"` + raw V8 syntax message | **Fail (`P3-BUG-012`)** |
| `GARB-SQLI-SEARCH` | Garbage | `GET /admin/users?search=...` | `search='; DROP TABLE users; --` | `200` empty filtered list | `200` (SQLi ආරක්ෂිතයි, නමුත් `search` param එක ignore වී සියලුම users return විය) | **Fail (`P3-BUG-012`)** |

---

## 5. තහවුරු වූ සජීවී දෝෂ ලේඛනය (Confirmed Dynamic Data Bug Register)

| Bug ID | මාතෘකාව (Title) | 5-Rule Link | හෙළි කළ ක්‍රමවේදය | Severity | අවම නැවත නිෂ්පාදන පියවර (Minimal Repro) | සජීවී සාක්ෂිය (Captured Evidence) | නිර්දේශිත විසඳුම |
| :--- | :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| **P3-BUG-001** | Topic Performance සීමාවේදී `49.5%`/`49.99%` → `Good` සහ `74.5%`/`74.99%` → `Very Good` ලෙස වැරදි වර්ගීකරණය | R1, R2, R4 | Boundary Condition Testing | **Critical** | 1. Essay එකකට `49.5/100` (හෝ `49.99`, `74.5`, `74.99`) ලකුණු දෙන්න. 2. `GET /api/v1/student/performance` call කරන්න. | `49.5%` → `pct=50, tier="Good"`; `49.99%` → `pct=50, tier="Good"`; `74.5%` → `pct=75, tier="Very Good"`; `74.99%` → `pct=75, tier="Very Good"` | `getDiagnosticTier()` වෙත යැවීමට පෙර SQL/JS මගින් integer වලට round කිරීම නවත්වන්න; exact unrounded ප්‍රතිශතයෙන් tier තීරණය කර display පමණක් round කරන්න. |
| **P3-BUG-002** | `awardedMark: null` යැවූ විට `0` ලෙස coerce වී ශිෂ්‍යයාගේ Essay ලකුණ `0%` බවට overwrite වේ | R2, R4 | Default / Empty / Null / Zero Partition | **Critical** | `POST /api/v1/teacher/assignments/:id/grade` වෙත `{"submissionId":"<id>","awardedMark":null,"feedback":null}` යවන්න. | `HTTP 200 OK`: `{"success":true,"data":{"awardedMark":0,"percentage":0,"message":"Mark and feedback recorded successfully."}}` | `z.coerce.number()` භාවිතයට පෙර `null`/`""`/`boolean` ප්‍රතික්ෂේප කරන්න (හෝ `z.number()` / strict numeric preprocess භාවිතා කර `400 VALIDATION_ERROR` දෙන්න). |
| **P3-BUG-003** | ගුරුවරයා දැනටමත් ලකුණු දුන් (`GRADED`) Essay පැවරුමකට ශිෂ්‍යයාට නැවත file upload කළ හැක | R2 | Garbage / State Data Test | **High** | 1. Essay submit කරන්න (`attempt 1`). 2. Teacher `grade` කරන්න (`80/100`). 3. Student නැවත `POST /student/assignments/:id/essay-submit` කරන්න. | `HTTP 200 OK`: `{"attemptNumber":2,"fileName":"clean.pdf",...}` (`US-046` අනුව graded පසු resubmit තහනම්). | `submitEssay` තුළ existing submission status `GRADED` නම් `400 ALREADY_GRADED` (හෝ `409`) ලෙස reject කරන්න. |
| **P3-BUG-004** | Release නොවූ / enroll නොවූ ශිෂ්‍යයාට `GET /student/reports/pdf` මගින් PDF download වේ | R2 | Test-to-Pass & Zero-State | **High** | Enroll නොවූ `studentZero` ටෝකනයෙන් `GET /api/v1/student/reports/pdf` call කරන්න. | `HTTP 200 OK`, `Content-Type: application/pdf`, `2,720 bytes` (`US-086`: unreleased reports download නොවිය යුතුය). | `student` role එක සඳහා `term_reports.status = 'RELEASED'` ඇත්නම් පමණක් PDF නිකුත් කරන්න; නැත්නම් `404 REPORT_NOT_RELEASED` දෙන්න. |
| **P3-BUG-005** | `256`-char filename upload කළ විට `HTTP 500 ENOENT` crash වී Windows server path එක leak වේ | R2, R4, R5 | Powers-of-Two Sub-Boundary (`256`) | **High** | `POST /api/v1/teacher/materials` වෙත `fileName: 'a'.repeat(252) + '.pdf'` යවන්න. | `HTTP 500 ENOENT`: `open 'D:\LMS-SE PROJECT\apps\api\storage\uploads\materials\fil_...aaaa.pdf'` | `sanitizeFileName()` තුළ filename දිග `<= 120` chars වලට safe-truncate කර (extension රඳවා) `VARCHAR(255)` සහ Windows `MAX_PATH` ආරක්ෂා කරන්න. |
| **P3-BUG-006** | `256`-char Assignment title යැවූ විට unhandled `HTTP 500` PostgreSQL `22001` crash වේ | R2, R4, R5 | Powers-of-Two Sub-Boundary (`254/255/256`) | **High** | `POST /api/v1/teacher/assignments` වෙත `title: 'T'.repeat(256)` යවන්න. | `HTTP 500`, `code: "22001"`, `message: "value too long for type character varying(255)"` | Zod schema වලට `.max(255)` එකතු කරන්න + `errorHandler` තුළ PostgreSQL `22001` → `400 VALUE_TOO_LONG` ලෙස map කරන්න. |
| **P3-BUG-007** | ASCII Null Byte (`\u0000`) text එකේ යැවූ විට unhandled `HTTP 500` PostgreSQL `22021` crash වේ | R2, R4, R5 | ASCII Sub-Boundary (`0x00`) | **High** | `POST /api/v1/teacher/assignments` වෙත `title: "Null\u0000Byte"` යවන්න. | `HTTP 500`, `code: "22021"`, `message: 'invalid byte sequence for encoding "UTF8": 0x00'` | Global input sanitization / Zod refinement මගින් `\u0000` reject (`400`) කරන්න + `errorHandler` තුළ `22021` → `400 INVALID_FORMAT` map කරන්න. |
| **P3-BUG-008** | `POST /admin/users` `129`-char සහ `2,000`-char passwords accept කරයි (`8–128` සීමාව නැත) | R2 | Boundary Condition Testing | **High** | `POST /api/v1/admin/users` වෙත `password` දිග `129` හෝ `2000` යවන්න. | `HTTP 201 Created` (Argon2id CPU/RAM DoS අවදානම; `US-004`/`008` උල්ලංඝනය). | `users.schema.ts` සහ `auth.schema.ts` password fields සියල්ලට `.max(128)` එකතු කරන්න. |
| **P3-BUG-009** | ප්‍රශ්න `0` ක් ඇති හිස් MCQ පැවරුමක් `isPublished: true` ලෙස publish කළ හැක | R2, R4 | Boundary Condition Testing (`0` Qs) | **Medium** | `POST /api/v1/teacher/assignments` වෙත `assignmentType: "MCQ", isPublished: true` (ප්‍රශ්න නැතිව) යවන්න. | `HTTP 201 Created`, `isPublished: true` | `assignmentType === 'MCQ'` නිර්මාණයේදී `isPublished: true` ඉල්ලූ විට ප්‍රශ්න අවම වශයෙන් `1`ක් තිබෙන තුරු draft ලෙස තබන්න හෝ `400` reject කරන්න. |
| **P3-BUG-010** | Attendance වලට `1800-01-01` සහ `3000-01-01` වැනි අසම්භාව්‍ය වර්ෂ save කළ හැක | R4 | Garbage / Domain-Invalid Data | **Medium** | `POST /api/v1/admin/attendance/mark` වෙත `date: "1800-01-01"` හෝ `"3000-01-01"` යවන්න. | `HTTP 200 OK` — දෙකම `attendance_records` හි save විය. | Attendance දින සාධාරණ ආයතනික සීමාවකට (උදා: active academic year ± 1 year හෝ `2000-01-01` සිට අද දිනය දක්වා) සීමා කරන්න. |
| **P3-BUG-011** | දැනටමත් කල් ඉකුත් වූ (Past) deadline එකක් සහිත Assignment එකක් publish කළ හැක | R4, R5 | Boundary Condition Testing | **Medium** | `POST /api/v1/teacher/assignments` වෙත ඊයේ දිනය `deadline` ලෙසත් `isPublished: true` ලෙසත් යවන්න. | `HTTP 201 Created` (ශිෂ්‍යයින්ට කිසිදා submit කළ නොහැකි assignment publish වේ). | `isPublished: true` නව assignment සඳහා `deadline > now` තහවුරු කරන්න (අතීත දිනයකට `400` දෙන්න). |
| **P3-BUG-012** | Malformed JSON වලට `SERVER_ERROR` + raw V8 text ලැබීම; `GET /admin/users?search=` query param නොසලකා හැරීම | R5 | Garbage & Error-Message Audit | **Low** | 1. `{bad json` → `POST /auth/login`. 2. `GET /admin/users?search=xyz_nonexistent`. | 1. `400`, `code: "SERVER_ERROR"`, `"Expected property name or '}' in JSON..."`. 2. `200` — filter නොවී සියලුම users return වේ. | `SyntaxError` JSON parser error වලට `code: "INVALID_JSON"` සහ සරල message එකක් දෙන්න; `GET /admin/users` query filter param නම (`search` vs `q`) API/UI අතර ගළපන්න. |

---

## 6. දෝෂ පණිවිඩ ගුණාත්මක විගණනය (Error-Message Quality Audit)

| Triggering Condition | HTTP Status | Exact Observed Error Message | Specified vs. Unspecified | Quality Verdict |
| :--- | :---: | :--- | :--- | :--- |
| Wrong password (`POST /auth/login`) | `401` | `INVALID_CREDENTIALS`: `"Invalid email address or password."` | Specified (`US-001`) | **Clear** (uniform, no user enumeration) |
| AI chat during active MCQ | `403` | `AI_SUSPENDED_DURING_EXAM`: `"AI Learning Assistant is temporarily locked while you have an active MCQ assignment in progress."` | Specified (`US-070`) | **Clear** |
| Spoofed `.exe` as `.pdf` / `.txt` as `.png` | `400` | `INVALID_FILE_SIGNATURE`: `"File content does not match the declared '.pdf' file type."` | Specified (`US-032`) | **Clear** |
| Batch upload `21` files | `400` | `TOO_MANY_FILES`: `"Upload batch exceeds the maximum limit of 20 files."` | Specified (`US-029`) | **Clear** |
| Inverted Term dates | `400` | `VALIDATION_ERROR`: `"Term start date must be earlier than end date."` | Specified (`US-020`) | **Clear** |
| `awardedMark: -1` / `maxMark: 0` | `400` | `VALIDATION_ERROR`: `"Too small: expected number to be >=0"` | Unspecified wording | **Acceptable** (slightly generic Zod default) |
| Malformed JSON `{bad json` | `400` | **`SERVER_ERROR`**: `"Expected property name or '}' in JSON at position 1 (line 1 column 2)"` | Unspecified | **Cryptic** (misleading `SERVER_ERROR` code + V8 parser message) |
| `256`-char Assignment Title | `500` | **`22001`**: `"value too long for type character varying(255)"` | Unspecified | **Raw DB Error / 500** (`P3-BUG-006`) |
| `0x00` Null Byte in Title | `500` | **`22021`**: `'invalid byte sequence for encoding "UTF8": 0x00'` | Unspecified | **Raw DB Error / 500** (`P3-BUG-007`) |
| `256`-char Filename Upload | `500` | **`ENOENT`**: `"ENOENT: no such file or directory, open 'D:\\LMS-SE PROJECT\\apps\\api\\storage\\...'"` | Unspecified | **Raw OS Path Leak / 500** (`P3-BUG-005`) |

---

## 7. Phase 04 (State/Concurrency) & Phase 05 (Code Review) සඳහා Bug-Cluster Hotspots

Ron Patton ගේ **"Bug Clustering"** මූලධර්මය අනුව, එකම ස්ථානවල දෝෂ කිහිපයක් පොකුරු වී ඇති බව නිරීක්ෂණය විය:

1. **Assignments & Grading Validation Layer (`teacher-assignments` + `student-assignments`) — ඉහළම පොකුර (5 Bugs):**
   - `P3-BUG-002` (`null` coerced to `0`), `P3-BUG-003` (resubmission after `GRADED`), `P3-BUG-006` (`256`-char `500`), `P3-BUG-007` (`\x00` `500`), `P3-BUG-009` (0-question published MCQ), `P3-BUG-011` (past deadline publish).
   - *Phase 04/05 Focus:* State transitions (`DRAFT → PUBLISHED → GRADED → LOCKED`), `z.coerce.number()` audit across **all** schemas, and concurrent submit/grade races.
2. **Topic Performance & Term Report Pipeline (`student-analytics`) — 2 Critical/High Bugs:**
   - `P3-BUG-001` (`49.5`/`49.99`/`74.5`/`74.99` misclassification due to premature integer rounding) & `P3-BUG-004` (unreleased PDF downloadable by student).
   - *Phase 04/05 Focus:* Exact floating-point vs SQL `ROUND()` audit and Term Report release state machine (`GENERATED` vs `RELEASED`).
3. **File Storage & Path Handling (`storage.service` + `teacher-materials`) — 1 High Path-Leak Crash:**
   - `P3-BUG-005` (`256`-char filename `ENOENT` + Windows `MAX_PATH` crash).
   - *Phase 04/05 Focus:* Filename length truncation, concurrent batch uploads, and error redaction.
4. **Global Schema Bounds & Error Middleware (`error.middleware`, `users.schema`, `attendance.schema`):**
   - `P3-BUG-008` (unbounded password length), `P3-BUG-010` (`1800`/`3000` dates), `P3-BUG-012` (JSON `SyntaxError` code & `GET /admin/users` query filter).
   - *Phase 05 Focus:* Audit every Zod schema for `.max()`, `null` coercion traps, `\x00` rejection, and PostgreSQL error code mapping (`22001`, `22021`).
