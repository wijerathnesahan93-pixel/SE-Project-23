# LPF IntelliLearn – Complete User Stories (US-001 to US-099)

## 1. Authentication and Access Control
- **US-001:** As a User, I want to log in securely to my role-specific portal so that I can access LPF IntelliLearn according to my permissions.
- **US-002:** As a User, I want to log out securely so that my authenticated session is terminated and my account remains protected.
- **US-003:** As a User, I want to recover a forgotten password through the system's secure password-recovery process so that I can regain access to my account.
- **US-004:** As the System, I want to hash user passwords securely and protect sessions and tokens so that credentials and authenticated sessions remain protected.
- **US-005:** As the System, I want to enforce server-side role-based authorization and record-ownership checks so that users can access only the data and operations they are permitted to use.
- **US-006:** As the System, I want to validate user input and use parameterized database queries so that invalid input and database-injection attacks are prevented.
- **US-007:** As the System, I want to handle errors securely so that error responses do not expose credentials, secrets, or confidential academic information.

## 2. User Account and Parent–Student Management
- **US-008:** As an Administrator, I want to create Student, Teacher, Parent, and permitted Administrator accounts so that authorized users can access LPF IntelliLearn.
- **US-009:** As an Administrator, I want to view and update user account details so that academy user records remain accurate.
- **US-010:** As an Administrator, I want to assign appropriate user roles so that each account receives the correct access permissions.
- **US-011:** As an Administrator, I want to activate or deactivate user accounts so that account access reflects the user's current authorization.
- **US-012:** As an Administrator, I want to link a Parent account to one or more Students so that parents can access their linked children's academic information.
- **US-013:** As an Administrator, I want to correct or remove incorrect Parent–Student links so that child-access permissions remain accurate.

## 3. Academic Structure and Institute Management
- **US-014:** As an Administrator, I want to create and edit the academy's custom Academic Level/Group names so that LPF IntelliLearn reflects the academy's actual academic structure.
- **US-015:** As an Administrator, I want to assign Students to their appropriate Academic Level/Group so that their academic records are associated with the correct group.
- **US-016:** As an Administrator, I want to create and update Subjects so that the academy's subject structure remains accurate.
- **US-017:** As an Administrator, I want to enroll Students in appropriate Subjects so that students can access their enrolled subjects and relevant academic content.
- **US-018:** As an Administrator, I want to assign Teachers to Subjects and Academic Levels/Groups so that teachers access only their assigned academic areas.
- **US-019:** As an Administrator, I want to create Academic Years and set the active Academic Year so that academic records are organized by academic period.
- **US-020:** As an Administrator, I want to create and configure Terms with names, start dates, and end dates so that academic records can be managed according to the correct term.
- **US-021:** As an Administrator, I want to manage the institute name, logo, address, telephone, email, and approved branding details so that academy information is accurate throughout the system and its generated reports.

## 4. Student Dashboard and Learning Materials
- **US-022:** As a Student, I want to view a personalized dashboard containing my subjects, learning materials, assignments, results, performance, attendance, reports, notifications, and AI Learning Assistant so that I can access my academic activities from one place.
- **US-023:** As a Student, I want to view my profile and assigned Academic Level/Group so that I can verify my personal and academic information.
- **US-024:** As a Student, I want to view only my enrolled Subjects and own academic records so that unrelated student information remains private.
- **US-025:** As a Student, I want to browse learning materials through the Subject → Topic → Subtopic → Files structure so that I can find relevant study resources.
- **US-026:** As a Student, I want to open and download authorized learning materials in approved file formats so that I can study the resources provided by my teachers.

## 5. Teacher Portal and Learning Material Management
- **US-027:** As a Teacher, I want to view only my assigned Subjects, Academic Levels/Groups, and relevant Students so that I can manage my assigned academic responsibilities.
- **US-028:** As a Teacher, I want to upload learning materials with a Subject, Topic, at least one Subtopic, and one or more files so that learning resources are organized for students.
- **US-029:** As a Teacher, I want to upload approved academic files with a maximum size of 50 MB per file and up to 20 files per upload batch so that I can share learning resources within the system's upload limits.
- **US-030:** As a Teacher, I want to enter Topic and Subtopic names as normal text so that the backend can create their identifiers and relationships automatically.
- **US-031:** As a Teacher, I want to view and update learning-material metadata and remove permitted materials so that the resources remain accurate and relevant.
- **US-032:** As the System, I want to validate uploaded file types and sizes and enforce authorized file access so that stored learning materials and student submissions remain protected.
- **US-033:** As the System, I want to store learning materials and student submissions in controlled storage with access metadata so that only authorized users can access the files.

## 6. Assignment Creation and Publication
- **US-034:** As a Teacher, I want to create an assignment for an assigned Subject and Academic Level/Group and select MCQ or Essay/File Submission as its type so that both assignment types are managed through one Assignments module.
- **US-035:** As a Teacher, I want to enter an assignment title, instructions, deadline, and permitted resources so that students receive the information needed to complete their work.
- **US-036:** As a Teacher, I want to publish assignments to the relevant Students in my assigned Subject and Academic Level/Group so that the intended students can access their coursework.
- **US-037:** As a Teacher, I want to create MCQ questions directly inside an assignment with a question, four options, one correct answer, and a Topic so that the assignment can be marked automatically and contribute to topic-performance calculations.
- **US-038:** As a Teacher, I want to edit or remove MCQ questions before publishing an assignment so that I can finalize its questions accurately.

## 7. Student Assignment Submission and MCQ Marking
- **US-039:** As a Student, I want to view assignments published for my enrolled Subjects so that I can identify the coursework relevant to me.
- **US-040:** As a Student, I want to answer and submit four-option MCQ assignments online so that my answers can be evaluated automatically.
- **US-041:** As the System, I want to compare each submitted MCQ answer with the teacher-defined correct answer and calculate the total questions, correct answers, incorrect answers, score, percentage, and topic-specific results so that MCQ assignments are marked automatically.
- **US-042:** As a Student, I want to view my MCQ score, percentage, correct and incorrect answers, and topic results so that I can understand my performance.
- **US-043:** As a Teacher, I want to view Students who completed an MCQ assignment, their scores, answer results, topic-level performance, and individual results so that I can review assignment outcomes.
- **US-044:** As a Teacher, I want to view group-level MCQ results for my assigned Academic Level/Groups so that I can identify topics requiring further revision.

## 8. Essay/File Submission and Manual Marking
- **US-045:** As a Teacher, I want to create an Essay/File Submission assignment with its Subject, Academic Level/Group, Topic, title, instructions, deadline, maximum mark, and optional resources so that students can submit work for manual evaluation.
- **US-046:** As a Student, I want to upload my completed work for an Essay/File Submission assignment before its deadline so that my teacher can evaluate it.
- **US-047:** As a Teacher, I want to view student submissions and their submission date and time so that I can monitor and evaluate submitted work.
- **US-048:** As a Teacher, I want to open or download a student's submitted work so that I can review it before assigning marks.
- **US-049:** As a Teacher, I want to enter an awarded mark and feedback for a submission so that the student receives manual academic evaluation.
- **US-050:** As a Teacher, I want to update marks and feedback where permitted so that corrections to a student's evaluation can be recorded.
- **US-051:** As the System, I want to calculate an essay/file assignment percentage using `(Awarded Mark ÷ Maximum Mark) × 100` and store the result as evidence for the assignment's Topic so that manual marking contributes to topic-performance analytics.
- **US-052:** As a Student, I want to view my awarded marks, percentage, teacher feedback, and topic result after grading so that I can understand my evaluation.

## 9. Topic-Level Performance Analytics
- **US-053:** As the System, I want to calculate MCQ topic percentages from questions associated with each Topic so that performance reflects the student's results in that topic.
- **US-054:** As the System, I want to normalize completed MCQ topic results and essay/file assignment results to percentages so that both result types can contribute consistently to topic-performance analytics.
- **US-055:** As the System, I want to calculate each Topic's overall performance by averaging all completed per-assignment/topic percentages for that Topic across all time so that the student's topic-performance summary reflects all available assignment evidence.
- **US-056:** As the System, I want to classify topic performance as Weak below 50%, Good from 50% to below 75%, and Very Good at 75% or above so that academic performance is categorized consistently.
- **US-057:** As a Student, I want to view my topic-performance percentages and Weak, Good, or Very Good classifications across my enrolled Subjects so that I can identify academic strengths and areas requiring revision.
- **US-058:** As a Teacher, I want to view individual Student topic-performance percentages and classifications for my assigned Subjects so that I can monitor student progress.
- **US-059:** As a Teacher, I want to view Academic Level/Group topic-performance summaries for my assigned Subjects so that I can identify areas requiring group revision.

## 10. Physical Term Examination Marks
- **US-060:** As a Teacher, I want to select an Academic Year, Term, Academic Level/Group, Subject, and Student when entering physical term examination marks so that marks are recorded against the correct academic records.
- **US-061:** As a Teacher, I want to enter and, where permitted, update marks from physical term examinations conducted outside LPF IntelliLearn so that the results can be included in official Term Academic Reports.

## 11. Student AI Learning Assistant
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

## 12. Attendance and QR Scanner Integration (Replaces RFID)
> **Approved Scope Note:** All commercial RFID-related requirements (`US-075`) are replaced by the in-app **QR Code Webcam Scanner & Student Digital ID QR** implementation. Do not implement RFID hardware/webhook endpoints.

- **US-075 (Fulfilled via QR Scanner):** As the System, I want to capture and store attendance records via Student Digital ID QR Code scanning (replacing commercial RFID hardware/webhooks) so that academy attendance is recorded and displayed in LPF IntelliLearn.
- **US-076:** As a Student, I want to view my present days, absent days, total attendance days, attendance percentage, and term attendance summary so that I can monitor my attendance.
- **US-077:** As a Teacher, I want to view authorized student attendance information and term attendance summaries for my assigned Academic Levels/Groups so that I can monitor attendance in my academic groups.
- **US-078:** As an Administrator, I want to view authorized student attendance data and attendance reports across the academy so that attendance can be supervised centrally.

## 13. Parent Portal
- **US-079:** As a Parent, I want to access a dedicated Parent Portal dashboard showing information for my linked child or children so that I can monitor their academic progress.
- **US-080:** As a Parent, I want to view my linked child's enrolled Subjects so that I can understand their academic enrollment.
- **US-081:** As a Parent, I want to view my linked child's assignment status, marks, and teacher feedback so that I can monitor coursework and academic evaluation.
- **US-082:** As a Parent, I want to view my linked child's physical term examination marks and released academic information so that I can monitor formal examination performance.
- **US-083:** As a Parent, I want to view attendance summaries for my linked child or children so that I can monitor their academy attendance.
- **US-084:** As a Parent, I want to access released Term Academic Reports for my linked child or children and download them where academy policy permits so that I can review official academic progress.
- **US-085:** As a Parent, I want to access only children linked to my account so that unrelated students' academic information remains private.

## 14. Term Academic Reports
- **US-086:** As a Student, I want to select an Academic Year and Term and download my official Term Academic Report PDF so that I can review my formal academic results.
- **US-087:** As the System, I want to generate a standardized Term Academic Report PDF containing institute details, student details, Academic Level/Group, enrolled Subjects, physical term examination marks, assignment marks for the selected Term, and term attendance so that official academic information is presented consistently.
- **US-088:** As the System, I want to exclude AI activity and detailed MCQ topic analytics from the official Term Academic Report so that it contains only the specified official academic information.
- **US-089:** As a Parent, I want to view released Term Academic Reports for my linked children so that I can review their official term results.
- **US-090:** As the System, I want to restrict Term Academic Report access to authorized users for the correct student so that confidential academic records cannot be accessed by unrelated users.

## 15. Notifications
- **US-091:** As a Student, I want to receive relevant notifications about new assignments, academic results, attendance information, released term reports, and academy announcements so that I can stay informed of important academic events.
- **US-092:** As a Teacher, I want to receive notifications about new assignment submissions, completed MCQ assignments, important student-performance information, and relevant academic events so that I can respond to student activity.
- **US-093:** As a Parent, I want to receive notifications about attendance, assignment information, academic results, released term reports, and academy announcements concerning my linked children so that I can stay informed of their academic progress.
- **US-094:** As an Administrator, I want to manage relevant academy and system notifications for Students, Teachers, and Parents so that stakeholders receive appropriate academic and institutional updates.

## 16. Security, Audit Logging, Backup, and Recovery
- **US-095:** As the System, I want to maintain audit logs of relevant security-sensitive and administrative activities so that important actions can be traced.
- **US-096:** As the System, I want to maintain secure backups of important application data so that academic records can be protected against data loss.
- **US-097:** As an authorized system operator, I want to recover application data from secure backups when required so that the system can be restored after data loss or failure.
- **US-098:** As the System, I want to enforce secure file access and scan uploaded files for malware where available so that file-related security risks are reduced.
- **US-099:** As the System, I want to keep API keys and other integration secrets on the backend so that sensitive credentials are never exposed to frontend users.
