# LPF IntelliLearn – සවිස්තරාත්මක යෙදුම් ආරක්ෂණ විගණන වාර්තාව (Security Audit Report)

**ඉලක්කගත පද්ධතිය:** LPF IntelliLearn Learning Management System (LMS)  
**මෘදුකාංග ගබඩාව (Repository):** `d:\LMS-SE PROJECT`  
**විගණනය කළ දිනය:** 2026 ඔක්තෝබර් 30  
**විගණක වර්ගීකරණය:** Senior Application Security Engineer & OWASP Security Specialist  
**විගණන ක්‍රමවේදය:** දැඩි කියවීම්-පමණක් ස්ථිතික කේත විගණනය (Strict Read-Only SAST & Architectural Code Audit)  
**වත්මන් තත්ත්වය:** පිළියම් යෙදීම සඳහා අනුමැතිය අපේක්ෂාවෙන් (Remediation Pending Approval)

---

## 1. විධායක සාරාංශය (Executive Summary)

**LPF IntelliLearn Learning Management System (LMS)** මෘදුකාංග පද්ධතිය සඳහා සම්පූර්ණ ස්ථිතික ආරක්ෂණ විගණනයක් (SAST) සහ ව්‍යුහාත්මක ආරක්ෂණ සමාලෝචනයක් සිදු කරන ලදී. මෙම පද්ධතිය TypeScript monorepo ව්‍යුහයක් මත පදනම්ව Express.js REST API (`@lpf/api`), Next.js 15 App Router Frontend (`@lpf/web`), බෙදාගත් කොන්ත්‍රාත්තු පැකේජය (`@lpf/shared`) සහ Supabase Cloud මත ධාවනය වන PostgreSQL දත්ත සමුදායකින් සමන්විත වේ.

### ප්‍රධාන සොයාගැනීම් (Key Findings)

පද්ධතියේ ආරක්ෂාව, දත්ත රහස්‍යභාවය සහ පරිපාලන අයිතීන් කෙරෙහි සෘජුවම බලපාන බරපතල ආරක්ෂක දුර්වලතා කිහිපයක් හඳුනා ගන්නා ලදී:

1. **Supabase Cloud දත්ත සමුදායේ රහස්‍ය මුරපද Git මඟින් නිරාවරණය වීම (Exposed Production DB Credentials):** `.env.example` ගොනුවේ 16 වන පේළියේ සජීවී Supabase PostgreSQL දත්ත සමුදායේ පරිශීලක නාමය සහ සැබෑ මුරපදය අඩංගු වන අතර, මෙම ගොනුව `.gitignore` මඟින් නිදහස් කර git හරහා commit කර ඇත.
2. **`preview=true` මඟින් පද්ධතියේ ආරක්ෂාව සම්පූර්ණයෙන්ම මඟහැරීම (Universal Authentication Bypass):** Next.js Edge Middleware (`apps/web/middleware.ts`) සහ Backend Routers තුළ සංවර්ධන කටයුතු සඳහා යොදාගත් `?preview=true` පරාමිතිය මඟින් කිසිදු මුරපදයක් හෝ Token එකක් නොමැතිව ඕනෑම කෙනෙකුට Admin, Teacher සහ Student ගිණුම් වෙත පිවිසීමට අවස්ථාව සැලසේ.
3. **Student Portal හි කිසිදු Authentication එකක් නොතිබීම සහ BOLA/IDOR අවදානම:** `student.route.ts` හි ඇති සියලුම API Endpoints සඳහා `requireAuth` හෝ කිසිදු පරිශීලක තහවුරු කිරීමක් නොමැත. ඕනෑම අයෙකුට `?studentId=` මඟින් වෙනත් ඕනෑම ශිෂ්‍යයෙකුගේ විභාග ලකුණු, පිළිතුරු පත්‍ර සහ ගුරුවරුන්ගේ අදහස් (Feedback) බැලීමටත්, ඔවුන් වෙනුවෙන් පැවරුම් (Assignments) Submit කිරීමටත් හැකියාව ඇත.
4. **අත්තනෝමතික CORS සැකසුම (Permissive CORS with Credentials):** Express API හි CORS සැකසුම මඟින් ඕනෑම වෙබ් අඩවියකට Credentials සහිතව API වෙත ප්‍රවේශ වීමට ඉඩ සලසා ඇත (`callback(null, true)` සමග `credentials: true`).
5. **ගුරුවරුන් අතර සීමා මායිම් නොමැතිකම (Horizontal Privilege Escalation):** ගුරුවරයෙකුට තමන්ට අදාළ නොවන වෙනත් විෂයයන්හි හෝ පන්තිවල පැවරුම් වෙනස් කිරීමට, මකා දැමීමට සහ ලකුණු ලබා දීමට හැකියාව ඇත.
6. **Parent Portal සහ Password Reset පද්ධතිය ක්‍රියාත්මක නොවීම:** දත්ත සමුදාය තුළ Parent-Student සබඳතා සහ Password Reset Tokens සඳහා වගු නිර්මාණය කර තිබුණද, Frontend හෝ Backend තුළ ඒ සඳහා අවශ්‍ය කේතයන් (Endpoints / UI) ක්‍රියාත්මක කර නොමැත.

### දුර්වලතා වර්ගීකරණ සාරාංශය (Vulnerability Summary)

| අවදානම් මට්ටම (Severity) | සංඛ්‍යාව | බලපෑම (Impact) |
|---|:---:|---|
| **අධි-තීරණාත්මක (CRITICAL)** | **4** | පද්ධතිය, දත්ත සමුදාය සහ පරිපාලන පාලනය සෘජුවම බිඳවැටීමේ අවදානම. |
| **ඉහළ (HIGH)** | **6** | අනවසර ගිණුම් පිවිසුම්, වරප්‍රසාද උසස් කරගැනීම් (Privilege Escalation) සහ දත්ත විකෘති කිරීම්. |
| **මධ්‍යම (MEDIUM)** | **6** | ආරක්ෂණ හිඩැස්, LocalStorage භාවිතය, අනාරක්ෂිත ගොනු සැකසුම් සහ DoS අවදානම්. |
| **අඩු (LOW)** | **3** | විගණන ලඝු-සටහන් (Audit Logs) දෝෂ, Pagination නොමැතිකම සහ පැකේජ දුර්වලතා. |
| **තොරතුරුමය (INFORMATIONAL)** | **2** | අසම්පූර්ණ අංග (Parent Portal, Password Reset) සහ අමතර ආරක්ෂක Headers. |
| **එකතුව (TOTAL)** | **21** | **සමස්ත පද්ධති අවදානම් තත්ත්වය: CRITICAL** |

---

## 2. පද්ධති ආරක්ෂණ දළ විශ්ලේෂණය (Architecture Overview)

* **Frontend (`@lpf/web`):** Next.js 15 (App Router). පරිශීලක සැසි `localStorage` (`lpf_auth_token`, `lpf_auth_user`) සහ සාමාන්‍ය Cookies (`lpf_auth_role`) මඟින් හසුරුවයි.
* **Backend (`@lpf/api`):** Node.js, Express, TypeScript. Port 4000 හි ධාවනය වේ. Routes: `/auth`, `/admin`, `/teacher`, `/student`.
* **Database:** Supabase Cloud (AWS Mumbai `ap-south-1`) මත PostgreSQL 18.x. වගු 33 කින් සමන්විත වේ.

---

## 3. විගණන විෂය පථය (Audit Scope)

විගණනය සඳහා පහත අංශ පූර්ණ ලෙස පරීක්ෂා කරන ලදී:
* මුරපද ගබඩා කිරීම, JWT සැසි සහ Token අවලංගු කිරීමේ ක්‍රමවේද.
* පරිපාලක (Admin), ගුරු (Teacher), ශිෂ්‍ය (Student) සහ දෙමාපිය (Parent) පිවිසුම් පාලනය (RBAC).
* Supabase / PostgreSQL දත්ත සමුදායේ ආරක්ෂාව, TLS සහතිකය සහ Row Level Security (RLS).
* API Endpoints හි Input Validation, CORS, Error Handling සහ BOLA/IDOR දුර්වලතා.
* Frontend XSS, Client-Side Validation සහ LocalStorage අවදානම්.
* ගොනු උඩුගත කිරීමේ (File Upload) ආරක්ෂාව.

---

## 4. තාක්ෂණික තක්සේරුව (Technology Stack Assessment)

| අංගය | තාක්ෂණය | අනුවාදය | ආරක්ෂණ තත්ත්වය |
|---|---|---|---|
| Runtime | Node.js | >=20.9.0 | Active LTS. |
| API Server | Express.js | ^4.21.2 | `helmet` වැනි අත්‍යවශ්‍ය ආරක්ෂක Middleware නොමැත. |
| Frontend | Next.js | ^15.1.6 | App Router; Client Cookies සඳහා `HttpOnly` නැත. |
| Database Client | `pg` | ^8.13.1 | TLS සහතික පරීක්ෂාව අක්‍රිය කර ඇත (`rejectUnauthorized: false`). |
| DB Engine | PostgreSQL | 18.x (Supabase) | Superuser මඟින් සම්බන්ධ වේ; RLS සක්‍රිය කළද Policies නැත. |
| Authentication | `jsonwebtoken`, `bcryptjs` | 9.0.2 / 2.4.3 | Bcrypt rounds 10; පෙරනිමි මුරපද (Default Passwords) පවතී. |

---

## 5. හඳුනාගත් ආරක්ෂක දුර්වලතා (Identified Vulnerabilities)

| අංකය (ID) | දුර්වලතාවය (Vulnerability) | බලපෑමට ලක්වූ අංගය | අවදානම් මට්ටම | සාක්ෂි (Evidence) | නිර්දේශිත විසඳුම (Recommendation) |
|---|---|---|---|---|---|
| **SEC-01** | Git හරහා Cloud Database මුරපදය නිරාවරණය වීම | `.env.example`, `.gitignore` | **CRITICAL** (CVSS: 9.3) | `.env.example` 16 පේළියේ සජීවී Supabase URL එක සහ මුරපදය commit කර ඇත. | වහාම Supabase DB මුරපදය වෙනස් කරන්න (Rotate); `.env.example` ගොනුවෙන් සැබෑ දත්ත ඉවත් කරන්න. |
| **SEC-02** | `preview=true` මඟින් Frontend Authentication මඟහැරීම | `apps/web/middleware.ts` | **CRITICAL** (CVSS: 9.3) | Middleware හි `!isPreview` පරීක්ෂාව නිසා `?preview=true` මඟින් Admin/Teacher වෙත කෙලින්ම පිවිසිය හැක. | Middleware හි ඇති `preview` bypass කේතය සම්පූර්ණයෙන්ම ඉවත් කර JWT පරික්ෂාව අනිවාර්ය කරන්න. |
| **SEC-03** | Student API හි Authentication නොමැතිකම සහ BOLA | `apps/api/src/routes/student.route.ts` | **CRITICAL** (CVSS: 9.2) | කිසිදු ශිෂ්‍ය route එකක `requireAuth` නැත; `req.query.studentId` මඟින් ඕනෑම කෙනෙකුගේ තොරතුරු බැලිය හැක. | සියලු routes සඳහා `requireAuth` යොදන්න; ශිෂ්‍ය අනන්‍යතාවය `req.user.id` වෙතින් පමණක් ලබාගන්න. |
| **SEC-04** | අනාරක්ෂිත CORS සැකසුම (Arbitrary Origin Reflection) | `apps/api/src/server.ts` | **CRITICAL** (CVSS: 9.0) | `server.ts` හි `callback(null, true)` සමග `credentials: true` සක්‍රිය කර ඇත. | විශ්වාසවන්ත domains පමණක් අනුමත වන පරිදි CORS සුරක්ෂිත කරන්න. |
| **SEC-05** | Backend API තුළ `preview=true` මඟින් Auth මඟහැරීම | `admin.route.ts`, `teacher.route.ts` | **HIGH** (CVSS: 8.7) | `req.query.preview === 'true'` පරීක්ෂාව මඟින් Backend Token පරීක්ෂාව මඟහැරිය හැක. | Backend Routers වෙතින් මෙම bypass සම්පූර්ණයෙන්ම ඉවත් කරන්න. |
| **SEC-06** | Cloud DB සම්බන්ධතාවයේ TLS සහතික පරීක්ෂාව අක්‍රිය වීම | `apps/api/src/db/index.ts` | **HIGH** (CVSS: 8.2) | `ssl: { rejectUnauthorized: false }` භාවිතය නිසා MitM ප්‍රහාර එල්ල විය හැක. | නිල Supabase CA සහතිකය ලබාගෙන `rejectUnauthorized: true` සක්‍රිය කරන්න. |
| **SEC-07** | Teacher Portal හි පන්ති/විෂය සීමා නොමැතිකම (BOLA) | `apps/api/src/routes/teacher.route.ts` | **HIGH** (CVSS: 8.6) | වෙනත් ගුරුවරුන්ගේ Assignments වෙනස් කිරීමට සහ Grade කිරීමට හැකියාව පවතී. | `teacher_assignments` වගුව පරීක්ෂා කර අදාළ ගුරුවරයාට පමණක් අවසර ලබාදෙන්න. |
| **SEC-08** | Token Revocation Fail-Open දෝෂය | `apps/api/src/middleware/auth.middleware.ts` | **HIGH** (CVSS: 7.7) | `user_sessions` හි දත්ත නොමැති විටද token එක පිළිගනී; `users.is_active` පරීක්ෂා නොවේ. | Session එකක් DB හි නොමැති නම් Token එක ප්‍රතික්ෂේප කරන්න; Deactivated ගිණුම් නවත්වන්න. |
| **SEC-09** | Next.js Middleware හි අනාරක්ෂිත Client Cookie භාවිතය | `apps/web/middleware.ts`, `apps/web/lib/auth.ts` | **HIGH** (CVSS: 7.5) | අත්සන් නොකළ (unsigned) `lpf_auth_role` Cookie එක මත පදනම්ව Route Guards ක්‍රියාත්මක වීම. | Client Cookies වෙනුවට Cryptographically Verified JWT Session එක පරීක්ෂා කරන්න. |
| **SEC-10** | Assignment File Links මඟින් Stored XSS ප්‍රහාර අවදානම | `grade/page.tsx`, `student.route.ts` | **HIGH** (CVSS: 8.5) | `<a href={activeSubmission.submittedFile.fileUrl}>` හි URL පරීක්ෂා නොකිරීම නිසා `javascript:` ක්‍රියාත්මක විය හැක. | Backend හි URL වල protocol එක (`https://` පමණක්) පරීක්ෂා කර තහවුරු කරන්න. |
| **SEC-11** | LocalStorage තුළ සංවේදී Token සහ දත්ත තැන්පත් කිරීම | `apps/web/lib/auth.ts`, `apps/web/lib/api.ts` | **MEDIUM** (CVSS: 6.8) | JWT සහ ශිෂ්‍ය ලකුණු `localStorage` හි තැන්පත් වීම නිසා XSS මඟින් සොරකම් කළ හැක. | `HttpOnly`, `Secure`, `SameSite=Strict` Cookies භාවිතයට මාරු වන්න. |
| **SEC-12** | Attendance CSV Export හි Formula Injection අවදානම | `apps/api/src/routes/admin.route.ts` | **MEDIUM** (CVSS: 6.5) | ශිෂ්‍ය නම් සහ QR Tokens කෙලින්ම CSV ගොනුවට එකතු කිරීම (`=`, `+`, `-`, `@` අක්ෂර පරීක්ෂා නොවේ). | CSV fields ආරම්භයේ ඇති සූත්‍ර අක්ෂර (`=`, `+`, `-`, `@`, `\|`) escape කරන්න. |
| **SEC-13** | Server-Side File Upload පද්ධතියක් නොතිබීම | `teacher.route.ts`, `student.route.ts` | **MEDIUM** (CVSS: 6.9) | සැබෑ ගොනු වෙනුවට client විසින් එවන ඕනෑම URL/නමක් දත්ත සමුදායට ඇතුළත් කරගැනීම. | නිසි Multipart Upload (S3/Supabase Storage Presigned URLs) සහ MIME Validation හඳුන්වා දෙන්න. |
| **SEC-14** | RLS සක්‍රිය කළද Policies නොමැතිකම සහ Superuser භාවිතය | `enable_rls.ts`, `apps/api/src/db/index.ts` | **MEDIUM** (CVSS: 5.9) | RLS Policies කිසිවක් නැත; Backend එක Superuser (`postgres`) ලෙස සම්බන්ධ වන නිසා RLS මඟහැරේ. | Least-Privilege DB User කෙනෙකු සාදා නිසි RLS Policies නිර්මාණය කරන්න. |
| **SEC-15** | විභාග කාල සීමාවන් Client-Side මඟින් පමණක් පාලනය වීම | `student.route.ts`, `mcq/page.tsx` | **MEDIUM** (CVSS: 5.3) | `POST /mcq-submit` හිදී Assignment Deadline එක හෝ ගතවූ කාලය පරීක්ෂා නොවීම. | Server-side හිදී `CURRENT_TIMESTAMP > deadline` දැයි පරීක්ෂා කර Submit වීම වළක්වන්න. |
| **SEC-16** | API Endpoints සඳහා Rate Limiting නොමැතිකම | `apps/api/src/server.ts` | **MEDIUM** (CVSS: 5.3) | `/login` හැර අනෙකුත් කිසිදු Route එකකට Request සීමා (Rate Limits) නොමැත. | `express-rate-limit` මඟින් සියලුම API Endpoints සඳහා සීමා පනවන්න. |
| **SEC-17** | දත්ත සමුදා විමසුම් වල Pagination සීමා නොමැතිකම (DoS) | `apps/api/src/routes/admin.route.ts` | **LOW** (CVSS: 4.8) | `GET /admin/users` මඟින් සියලුම පරිශීලකයින් එකවර ලබාගැනීම (`LIMIT`/`OFFSET` නැත). | අනිවාර්ය Pagination (`limit`, `offset` හෝ cursor) ක්‍රියාත්මක කරන්න. |
| **SEC-18** | Audit Log හි පරිපාලක වෙනුවට ඉලක්කගත පරිශීලකයා සටහන් වීම | `apps/api/src/routes/admin.route.ts` | **LOW** (CVSS: 4.6) | `PUT /users/:id` හිදී ක්‍රියාව කළ අය ලෙස `req.user.id` වෙනුවට modified user ගේ ID සටහන් වීම. | සැමවිටම `req.user.id` අගය `user_id` ලෙස Audit Log හි සටහන් කරන්න. |
| **SEC-19** | Monorepo පැකේජ වල පවතින දුර්වලතා (Known CVEs) | `package.json` | **LOW** (CVSS: 4.6) | `body-parser` (DoS) සහ `postcss` (XSS/File Read) දුර්වලතා හමුවීම. | `npm audit fix` හෝ ආරක්ෂිත නව අනුවාද ස්ථාපනය කරන්න. |
| **SEC-20** | Parent Portal සහ Password Reset ක්‍රියාත්මක නොවීම | Architecture / Routes | **INFORMATIONAL** | දත්ත සමුදායේ වගු තිබුණද කේතයන් සහ UI ක්‍රියාත්මක කර නොමැත. | දෙමාපියන් සඳහා වෙනම Portal එකක් සහ ස්වයංක්‍රීය Password Reset සේවාව සකස් කරන්න. |
| **SEC-21** | Next.js හි ආරක්ෂිත HTTP Headers නොමැතිකම | `apps/web/next.config.ts` | **INFORMATIONAL** | CSP, HSTS, X-Frame-Options වැනි Headers Next.js හි සකස් කර නොමැත. | `next.config.ts` තුළ ආරක්ෂිත HTTP Headers ඇතුළත් කරන්න. |

---

## 6. නිර්දේශිත පිළියම් සැලැස්ම (Recommended Remediation Plan)

> [!IMPORTANT]
> මෙම විගණනය **කියවීම්-පමණක් (Read-Only)** ආකාරයෙන් සිදු කර ඇති බැවින් කිසිදු කේතයක් වෙනස් කර නොමැත. පහත දැක්වෙන්නේ ඔබේ අනුමැතියෙන් පසුව ක්‍රියාත්මක කළ හැකි පියවරයන්ය:

### 1 වන අදියර: කඩිනම් ක්‍රියාමාර්ග (පැය 24 ක් ඇතුළත)
1. **Supabase Database මුරපදය වහාම වෙනස් කිරීම:** Supabase Dashboard වෙත ගොස් නව ශක්තිමත් මුරපදයක් ලබා දෙන්න. `.env.example` වෙතින් සැබෑ මුරපදය ඉවත් කරන්න.
2. **`preview=true` Backdoor ඉවත් කිරීම:** `middleware.ts`, `admin.route.ts`, සහ `teacher.route.ts` වෙතින් `preview` bypass කේතයන් සම්පූර්ණයෙන්ම ඉවත් කරන්න.
3. **CORS ප්‍රතිපත්තිය නිවැරදි කිරීම:** `server.ts` හි `callback(null, true)` වෙනුවට නිල domain නාම පමණක් අනුමත කරන්න.

### 2 වන අදියර: ප්‍රවේශ පාලනය සහ Authentication ශක්තිමත් කිරීම (දින 2 - 5)
1. **Student Routes සුරක්ෂිත කිරීම:** `student.route.ts` සඳහා `requireAuth` සහ `requireRole(['STUDENT'])` යොදන්න.
2. **ගුරු භූමිකාවේ සීමා පැනවීම (BOLA වැළැක්වීම):** ගුරුවරයෙකුට අදාළ විෂයයන් සහ පන්ති පමණක් කළමනාකරණය කළ හැකි පරිදි පරීක්ෂා කිරීම් එක් කරන්න.
3. **Session Check Fail-Open දෝෂය නිවැරදි කිරීම:** Deactivated ගිණුම් වල Token වහාම අවලංගු වන පරිදි සකසන්න.

### 3 වන අදියර: දත්ත සහ ප්‍රවාහන ආරක්ෂාව (දින 6 - 10)
1. **Supabase TLS සහතිකය තහවුරු කිරීම:** `rejectUnauthorized: true` සක්‍රිය කර නිල CA සහතිකය ලබා දෙන්න.
2. **CSV Formula Injection වැළැක්වීම:** Export වන ශිෂ්‍ය නම් සහ Tokens වල සූත්‍ර අක්ෂර escape කරන්න.
3. **ගොනු සබැඳි (File URLs) පරීක්ෂා කිරීම:** `javascript:` වැනි අනාරක්ෂිත protocols අවහිර කරන්න.

---

## 7. අවසාන ආරක්ෂණ තක්සේරුව (Final Assessment)

LPF IntelliLearn පද්ධතිය අධ්‍යාපනික අවශ්‍යතා සඳහා මනාව සැලසුම් කර ඇති ව්‍යුහයකින් යුක්ත වුවද, **දැනට පවතින තත්ත්වය අනුව එය නිෂ්පාදන පරිසරයක (Production Environment) භාවිතයට ගැනීම අතිශයින්ම අවදානම් සහගතය.**

ඉහත සඳහන් කළ **Critical** සහ **High** අවදානම් පළමුව විසඳීමෙන් පද්ධතිය විශ්වාසදායක සහ ආරක්ෂිත මට්ටමකට ගෙන ආ හැක.

**විගණන තත්ත්වය:** සාර්ථකව අවසන් කරන ලදී  
**පිළියම් යෙදීමේ තත්ත්වය:** පරිශීලක අනුමැතිය අපේක්ෂාවෙන් (කිසිදු කේතයක් වෙනස් කර නැත)
