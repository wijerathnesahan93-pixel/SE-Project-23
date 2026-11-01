import { Router, Request, Response, NextFunction } from 'express';
import { USER_ROLES, APIResponse } from '@lpf/shared';
import { query } from '../db';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

export const studentRouter = Router();

// Strictly protect all Student Portal routes: Require valid JWT with STUDENT or ADMIN role
studentRouter.use(requireAuth, requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN]));

// Helper to resolve the authenticated target student ID securely
function resolveTargetStudentId(req: Request, requestedStudentId?: string): string {
  if (req.user?.role === USER_ROLES.STUDENT) {
    return req.user.id;
  }
  if (req.user?.role === USER_ROLES.ADMIN && requestedStudentId) {
    return String(requestedStudentId).trim();
  }
  return req.user?.id || '';
}

// Helper to determine diagnostic tier
function getDiagnosticTier(percentage: number): { label: string; color: 'green' | 'amber' | 'red' } {
  if (percentage >= 75) {
    return { label: 'Very Good (75% and above)', color: 'green' };
  } else if (percentage >= 50) {
    return { label: 'Good (50% - 74%)', color: 'amber' };
  }
  return { label: 'Weak (below 50%)', color: 'red' };
}

// ----------------------------------------------------------------------------
// 1. Student Assignments List Hub (US-039)
// ----------------------------------------------------------------------------
studentRouter.get('/assignments', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);

    // Find student's academic group if studentId provided
    let groupIds: string[] = [];
    if (studentId) {
      const groupRes = await query(`
        SELECT academic_group_id 
        FROM student_group_assignments 
        WHERE student_id = $1 AND is_active = true
      `, [studentId]);
      groupIds = groupRes.rows.map(r => r.academic_group_id);
    }

    // Query published assignments
    let sql = `
      SELECT 
        a.id, 
        a.title, 
        a.instructions, 
        a.assignment_type, 
        a.deadline, 
        a.max_mark, 
        a.is_published, 
        a.published_at,
        s.id as subject_id, 
        s.name as subject_name, 
        s.code as subject_code,
        t.id as topic_id, 
        t.name as topic_name,
        ag.id as academic_group_id,
        ag.custom_name as academic_group_name,
        u.first_name as teacher_first_name, 
        u.last_name as teacher_last_name,
        sub.id as submission_id,
        sub.status as submission_status,
        sub.final_score,
        sub.final_percentage,
        sub.final_feedback,
        sub.created_at as submitted_at,
        (
          SELECT count(*)::int 
          FROM mcq_questions mq 
          WHERE mq.assignment_id = a.id
        ) as question_count,
        (
          SELECT count(*)::int
          FROM mcq_submission_answers msa
          WHERE msa.submission_id = sub.id AND msa.is_correct = true
        ) as correct_answers_count,
        (
          SELECT sf.file_name
          FROM submission_versions sv
          JOIN submission_files sf ON sf.submission_version_id = sv.id
          WHERE sv.submission_id = sub.id
          ORDER BY sv.attempt_number DESC, sf.uploaded_at DESC
          LIMIT 1
        ) as submitted_file_name,
        (
          SELECT sv.note_text
          FROM submission_versions sv
          WHERE sv.submission_id = sub.id
          ORDER BY sv.attempt_number DESC
          LIMIT 1
        ) as student_submission_note
      FROM assignments a
      JOIN subjects s ON a.subject_id = s.id
      JOIN topics t ON a.topic_id = t.id
      JOIN academic_groups ag ON a.academic_group_id = ag.id
      JOIN users u ON a.created_by = u.id
      LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
      WHERE a.is_published = true
    `;

    const params: any[] = [studentId || null];

    if (groupIds.length > 0) {
      sql += ` AND a.academic_group_id = ANY($2)`;
      params.push(groupIds);
    }

    sql += ` ORDER BY a.deadline ASC`;

    const result = await query(sql, params);
    const now = new Date();

    const assignments = result.rows.map((row) => {
      const deadlineDate = new Date(row.deadline);
      const isPastDeadline = deadlineDate < now;
      const isSubmitted = !!row.submission_id && (row.submission_status === 'SUBMITTED' || row.submission_status === 'GRADED');
      const isGraded = row.submission_status === 'GRADED';

      let status: 'Pending' | 'In Progress' | 'Submitted' | 'Evaluated' | 'Overdue' = 'Pending';
      if (isGraded) {
        status = 'Evaluated';
      } else if (isSubmitted) {
        status = 'Submitted';
      } else if (isPastDeadline) {
        status = 'Overdue';
      } else {
        const diffHours = (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60);
        if (diffHours <= 24 && diffHours > 0) {
          status = 'Pending';
        }
      }

      const percentageVal = row.final_percentage !== null ? parseFloat(row.final_percentage) : null;
      const scoreVal = row.final_score !== null ? parseFloat(row.final_score) : null;
      const maxMarkVal = parseFloat(row.max_mark) || 100;

      let tierInfo = null;
      if (percentageVal !== null) {
        tierInfo = getDiagnosticTier(percentageVal);
      }

      return {
        id: row.id,
        title: row.title,
        instructions: row.instructions,
        assignmentType: row.assignment_type as 'MCQ' | 'ESSAY',
        deadline: row.deadline,
        maxMark: maxMarkVal,
        status,
        submissionStatus: row.submission_status || null,
        subject: {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code,
        },
        topic: {
          id: row.topic_id,
          name: row.topic_name,
        },
        academicGroup: {
          id: row.academic_group_id,
          name: row.academic_group_name,
        },
        teacher: {
          name: `${row.teacher_first_name} ${row.teacher_last_name}`.trim(),
        },
        questionCount: row.question_count || 0,
        submission: row.submission_id
          ? {
              id: row.submission_id,
              status: row.submission_status,
              score: scoreVal,
              percentage: percentageVal,
              maxMark: maxMarkVal,
              diagnosticTier: tierInfo?.label || null,
              tierColor: tierInfo?.color || 'amber',
              feedback: row.final_feedback || null,
              submittedAt: row.submitted_at,
              correctAnswersCount: row.correct_answers_count || 0,
              submittedFileName: row.submitted_file_name || null,
              submissionNote: row.student_submission_note || null,
            }
          : null,
      };
    });

    const counts = {
      all: assignments.length,
      pending: assignments.filter(a => a.status === 'Pending' || (a.status as string) === 'In Progress' || a.status === 'Overdue').length,
      submitted: assignments.filter(a => a.status === 'Submitted').length,
      evaluated: assignments.filter(a => a.status === 'Evaluated').length,
    };

    res.json({
      success: true,
      data: {
        counts,
        assignments,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 2. Student Active MCQ Attempt Details (US-040)
// ----------------------------------------------------------------------------
studentRouter.get('/assignments/:id/mcq', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);

    // Fetch assignment metadata
    const asgRes = await query(`
      SELECT 
        a.id, a.title, a.instructions, a.assignment_type, a.deadline, a.max_mark, a.is_published,
        s.id as subject_id, s.name as subject_name, s.code as subject_code,
        t.id as topic_id, t.name as topic_name,
        ag.id as academic_group_id, ag.custom_name as academic_group_name
      FROM assignments a
      JOIN subjects s ON a.subject_id = s.id
      JOIN topics t ON a.topic_id = t.id
      JOIN academic_groups ag ON a.academic_group_id = ag.id
      WHERE a.id = $1 AND a.is_published = true AND a.assignment_type = 'MCQ'
    `, [id]);

    if (asgRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'MCQ assessment not found or not published' },
      });
      return;
    }

    const assignment = asgRes.rows[0];

    // Check if student already submitted
    let existingSubmission = null;
    if (studentId) {
      const subRes = await query(`
        SELECT id, status, final_score, final_percentage, created_at 
        FROM submissions 
        WHERE assignment_id = $1 AND student_id = $2
      `, [id, studentId]);
      if (subRes.rows.length > 0) {
        existingSubmission = subRes.rows[0];
      }
    }

    // Fetch questions - STRICTLY OMIT correct_option and solution_rationale for exam integrity!
    const qRes = await query(`
      SELECT 
        id, 
        sort_order, 
        title, 
        question_text, 
        allocated_marks, 
        image_url, 
        option_a, 
        option_b, 
        option_c, 
        option_d
      FROM mcq_questions
      WHERE assignment_id = $1
      ORDER BY sort_order ASC
    `, [id]);

    res.json({
      success: true,
      data: {
        assignment: {
          id: assignment.id,
          title: assignment.title,
          instructions: assignment.instructions,
          deadline: assignment.deadline,
          subject: {
            id: assignment.subject_id,
            name: assignment.subject_name,
            code: assignment.subject_code,
          },
          topic: {
            id: assignment.topic_id,
            name: assignment.topic_name,
          },
          academicGroup: {
            id: assignment.academic_group_id,
            name: assignment.academic_group_name,
          },
        },
        questions: qRes.rows,
        totalQuestions: qRes.rows.length,
        isAlreadySubmitted: !!existingSubmission,
        existingSubmission,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 3. Student Submit MCQ Assessment & Instant Auto-Evaluation (US-040, US-041)
// ----------------------------------------------------------------------------
studentRouter.post('/assignments/:id/mcq-submit', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { studentId, answers } = req.body;
    const targetStudentId = resolveTargetStudentId(req, studentId);

    if (!targetStudentId) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'Student ID could not be identified' },
      });
      return;
    }

    // Verify assignment exists and is published
    const asgRes = await query(`
      SELECT a.id, a.title, a.max_mark, a.deadline, t.name as topic_name
      FROM assignments a
      JOIN topics t ON a.topic_id = t.id
      WHERE a.id = $1 AND a.is_published = true AND a.assignment_type = 'MCQ'
    `, [id]);

    if (asgRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'MCQ assessment not found' },
      });
      return;
    }

    const assignment = asgRes.rows[0];

    // Enforce server-side deadline verification (SEC-15)
    if (assignment.deadline && new Date(assignment.deadline) < new Date()) {
      res.status(400).json({
        success: false,
        error: { code: 'DEADLINE_EXPIRED', message: 'The submission deadline for this assessment has expired.' },
      });
      return;
    }

    // Check if already submitted
    const checkSub = await query(`
      SELECT id FROM submissions WHERE assignment_id = $1 AND student_id = $2
    `, [id, targetStudentId]);

    if (checkSub.rows.length > 0) {
      res.status(400).json({
        success: false,
        error: { code: 'ALREADY_SUBMITTED', message: 'You have already submitted this assessment (one attempt permitted).' },
      });
      return;
    }

    // Fetch official questions with correct options
    const qRes = await query(`
      SELECT id, sort_order, correct_option, allocated_marks, title
      FROM mcq_questions
      WHERE assignment_id = $1
      ORDER BY sort_order ASC
    `, [id]);

    const questions = qRes.rows;
    let totalMarks = 0;
    let earnedMarks = 0;
    let correctCount = 0;

    const evaluationRecords: Array<{
      questionId: string;
      selectedOption: string;
      isCorrect: boolean;
    }> = [];

    for (const q of questions) {
      const qMark = parseFloat(q.allocated_marks) || 1.0;
      totalMarks += qMark;

      const selected = (answers && answers[q.id]) ? String(answers[q.id]).toUpperCase() : '';
      const isCorrect = selected === q.correct_option;

      if (isCorrect) {
        earnedMarks += qMark;
        correctCount += 1;
      }

      evaluationRecords.push({
        questionId: q.id,
        selectedOption: selected || 'NONE',
        isCorrect,
      });
    }

    const percentage = totalMarks > 0 ? (earnedMarks / totalMarks) * 100 : 0;
    const tier = getDiagnosticTier(percentage);
    const feedbackNote = `Auto-marked assessment. Student scored ${earnedMarks}/${totalMarks} (${percentage.toFixed(1)}%). Topic '${assignment.topic_name}' evidence updated to ${tier.label}.`;

    // Create submission record
    const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await query(`
      INSERT INTO submissions (
        id, assignment_id, student_id, status, current_attempt_number,
        final_score, final_percentage, final_feedback, graded_at, created_at, updated_at
      )
      VALUES ($1, $2, $3, 'GRADED', 1, $4, $5, $6, NOW(), NOW(), NOW())
    `, [subId, id, targetStudentId, earnedMarks, percentage.toFixed(2), feedbackNote]);

    // Bulk insert answers into mcq_submission_answers in a single batch query
    const validRecords = evaluationRecords.filter((r) => r.selectedOption !== 'NONE');
    if (validRecords.length > 0) {
      const values: any[] = [];
      const valueClauses = validRecords.map((rec, i) => {
        const offset = i * 5;
        const ansId = `ans_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
        values.push(ansId, subId, rec.questionId, rec.selectedOption, rec.isCorrect);
        return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`;
      });

      await query(
        `INSERT INTO mcq_submission_answers (id, submission_id, question_id, selected_option, is_correct)
         VALUES ${valueClauses.join(', ')}`,
        values
      );
    }

    res.json({
      success: true,
      data: {
        submissionId: subId,
        score: earnedMarks,
        totalMarks,
        percentage: parseFloat(percentage.toFixed(1)),
        correctCount,
        totalQuestions: questions.length,
        diagnosticTier: tier.label,
        tierColor: tier.color,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 4. Student Essay Coursework Submission (US-045, US-046)
// ----------------------------------------------------------------------------
studentRouter.post('/assignments/:id/essay-submit', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { studentId, fileName, fileUrl, fileSize, noteText } = req.body;
    const targetStudentId = resolveTargetStudentId(req, studentId);

    if (!targetStudentId || !fileName) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'Student ID and file name are required' },
      });
      return;
    }

    // Verify assignment exists and is published
    const asgRes = await query(`
      SELECT id, title, assignment_type, deadline FROM assignments WHERE id = $1 AND is_published = true
    `, [id]);

    if (asgRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Assignment not found' },
      });
      return;
    }

    const assignment = asgRes.rows[0];

    // Enforce server-side deadline verification (SEC-15)
    if (assignment.deadline && new Date(assignment.deadline) < new Date()) {
      res.status(400).json({
        success: false,
        error: { code: 'DEADLINE_EXPIRED', message: 'The submission deadline for this assignment has expired.' },
      });
      return;
    }

    // Validate fileUrl scheme to prevent Stored XSS (SEC-10)
    const rawUrl = String(fileUrl || '').trim();
    const isSafeUrl = !rawUrl || rawUrl.startsWith('https://') || rawUrl.startsWith('http://') || rawUrl.startsWith('/uploads/');
    if (rawUrl && !isSafeUrl) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_FILE_URL', message: 'Insecure file URL provided. Only HTTP(S) or local upload paths are permitted.' },
      });
      return;
    }

    // Sanitize file name
    const cleanFileName = String(fileName).replace(/[^a-zA-Z0-9._\-]/g, '_');
    const safeUrl = (isSafeUrl && rawUrl) ? rawUrl : `/uploads/coursework/${encodeURIComponent(cleanFileName)}`;
    const safeSize = Number(fileSize) || 1048576; // Default ~1MB

    // Check if submission already exists, otherwise create
    let subId = '';
    const checkSub = await query(`SELECT id FROM submissions WHERE assignment_id = $1 AND student_id = $2`, [id, targetStudentId]);

    if (checkSub.rows.length > 0) {
      subId = checkSub.rows[0].id;
      await query(`
        UPDATE submissions 
        SET status = 'SUBMITTED', updated_at = NOW() 
        WHERE id = $1
      `, [subId]);
    } else {
      subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await query(`
        INSERT INTO submissions (id, assignment_id, student_id, status, current_attempt_number, created_at, updated_at)
        VALUES ($1, $2, $3, 'SUBMITTED', 1, NOW(), NOW())
      `, [subId, id, targetStudentId]);
    }

    // Create submission version
    const verId = `ver_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await query(`
      INSERT INTO submission_versions (id, submission_id, attempt_number, submitted_at, note_text)
      VALUES ($1, $2, 1, NOW(), $3)
    `, [verId, subId, String(noteText || '').slice(0, 1000)]);

    // Create submission file record
    const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await query(`
      INSERT INTO submission_files (id, submission_version_id, file_name, file_url, file_size_bytes, mime_type)
      VALUES ($1, $2, $3, $4, $5, 'application/pdf')
    `, [fileId, verId, cleanFileName, safeUrl, safeSize]);

    res.json({
      success: true,
      data: {
        submissionId: subId,
        fileName: cleanFileName,
        submittedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 5. Student Result & Pedagogical Feedback Review (US-042, US-046)
// ----------------------------------------------------------------------------
studentRouter.get('/assignments/:id/result', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);

    // Fetch assignment & submission strictly scoped to this student
    const asgRes = await query(`
      SELECT 
        a.id, a.title, a.instructions, a.assignment_type, a.max_mark,
        s.name as subject_name, s.code as subject_code,
        t.name as topic_name,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name,
        sub.id as submission_id,
        sub.status as submission_status,
        sub.final_score,
        sub.final_percentage,
        sub.final_feedback,
        sub.created_at as submitted_at,
        (
          SELECT sv.note_text
          FROM submission_versions sv
          WHERE sv.submission_id = sub.id
          ORDER BY sv.attempt_number DESC
          LIMIT 1
        ) as student_submission_note,
        (
          SELECT sf.file_name
          FROM submission_versions sv
          JOIN submission_files sf ON sf.submission_version_id = sv.id
          WHERE sv.submission_id = sub.id
          ORDER BY sv.attempt_number DESC, sf.uploaded_at DESC
          LIMIT 1
        ) as submitted_file_name
      FROM assignments a
      JOIN subjects s ON a.subject_id = s.id
      JOIN topics t ON a.topic_id = t.id
      JOIN users u ON a.created_by = u.id
      LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
      WHERE a.id = $2
    `, [studentId, id]);

    if (asgRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Assignment not found' },
      });
      return;
    }

    const row = asgRes.rows[0];
    const percentage = row.final_percentage !== null ? parseFloat(row.final_percentage) : 0;
    const tier = getDiagnosticTier(percentage);

    // If MCQ: fetch questions with student answer, correct key, and rationale
    let mcqBreakdown: any[] = [];
    if (row.assignment_type === 'MCQ' && row.submission_id) {
      const qRes = await query(`
        SELECT 
          q.id,
          q.sort_order,
          q.title,
          q.question_text,
          q.allocated_marks,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          COALESCE(q.solution_rationale, q.explanation, '') as solution_rationale,
          ans.selected_option,
          ans.is_correct
        FROM mcq_questions q
        LEFT JOIN mcq_submission_answers ans ON ans.question_id = q.id AND ans.submission_id = $1
        WHERE q.assignment_id = $2
        ORDER BY q.sort_order ASC
      `, [row.submission_id, id]);

      mcqBreakdown = qRes.rows.map(q => ({
        id: q.id,
        sortOrder: q.sort_order,
        title: q.title || `Question ${q.sort_order}`,
        questionText: q.question_text,
        allocatedMarks: parseFloat(q.allocated_marks) || 1.0,
        options: {
          A: q.option_a,
          B: q.option_b,
          C: q.option_c,
          D: q.option_d,
        },
        selectedOption: q.selected_option || 'NOT_ANSWERED',
        correctOption: q.correct_option,
        isCorrect: q.is_correct === true,
        solutionRationale: q.solution_rationale || '',
      }));
    }

    res.json({
      success: true,
      data: {
        assignment: {
          id: row.id,
          title: row.title,
          instructions: row.instructions,
          assignmentType: row.assignment_type,
          maxMark: parseFloat(row.max_mark) || 100,
          subject: { name: row.subject_name, code: row.subject_code },
          topic: { name: row.topic_name },
          teacher: { name: `${row.teacher_first_name} ${row.teacher_last_name}`.trim() },
        },
        submission: {
          id: row.submission_id,
          status: row.submission_status,
          score: row.final_score !== null ? parseFloat(row.final_score) : null,
          percentage,
          diagnosticTier: tier.label,
          tierColor: tier.color,
          feedback: row.final_feedback,
          submittedAt: row.submitted_at,
          submittedFileName: row.submitted_file_name,
          submissionNote: row.student_submission_note,
        },
        mcqBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 6. Student Dashboard Overview Hub (US-039, Student Home - Matching Image 3)
// ----------------------------------------------------------------------------
studentRouter.get('/dashboard-overview', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);

    // 1. Fetch Student profile & academic group
    const userRes = await query(`
      SELECT 
        u.id, u.first_name, u.last_name, u.email,
        ag.id as group_id, ag.custom_name as group_name, ag.class_code,
        al.custom_name as level_name
      FROM users u
      LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
      LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
      LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
      WHERE u.id = $1
      LIMIT 1
    `, [studentId]);

    const userRow = userRes.rows[0];
    const studentProfile = {
      id: userRow?.id || studentId,
      firstName: userRow?.first_name || 'Kavindi',
      lastName: userRow?.last_name || 'Perera',
      fullName: `${userRow?.first_name || 'Kavindi'} ${userRow?.last_name || 'Perera'}`.trim(),
      email: userRow?.email || 'kavindi.perera@student.lpf.lk',
      initials: `${(userRow?.first_name || 'K')[0]}${(userRow?.last_name || 'P')[0]}`.toUpperCase(),
      studentCode: userRow?.class_code ? `LPF-ST-${userRow.id.substring(userRow.id.length - 4).toUpperCase()}` : 'LPF-ST-0284',
      academicGroup: userRow?.group_name || 'Cambridge Upper Secondary / Year 10-A',
      academicLevel: userRow?.level_name || 'Cambridge IGCSE',
    };

    // 2. Fetch Attendance Summary
    const attRes = await query(`
      SELECT 
        count(*)::int as total_records,
        count(CASE WHEN status = 'PRESENT' THEN 1 END)::int as present_count
      FROM attendance_records
      WHERE student_id = $1
    `, [studentId]);

    const totalDays = attRes.rows[0]?.total_records || 0;
    const presentDays = attRes.rows[0]?.present_count || 0;
    const turnoutRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 94;
    const attendanceSummary = {
      totalDays,
      presentDays,
      turnoutRate,
      statusLabel: turnoutRate >= 80 ? 'CAIE Qualified (≥80%)' : 'Attendance Advisory Required',
      todayStatus: 'PRESENT',
    };

    // 3. Fetch Enrolled Subjects
    const subjRes = await query(`
      SELECT 
        s.id, s.name, s.code, s.description, s.cover_image_url,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name,
        (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
      FROM subjects s
      LEFT JOIN subject_enrollments se ON se.subject_id = s.id AND se.student_id = $1
      LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id
      LEFT JOIN users u ON u.id = ta.teacher_id
      GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url, u.first_name, u.last_name
      ORDER BY s.name ASC
      LIMIT 6
    `, [studentId]);

    let subjectsList = subjRes.rows;
    // If not enrolled directly, check academic group subjects
    if (subjectsList.length === 0) {
      const groupSubjRes = await query(`
        SELECT 
          s.id, s.name, s.code, s.description, s.cover_image_url,
          u.first_name as teacher_first_name, u.last_name as teacher_last_name,
          (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
        FROM student_group_assignments sga
        JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
        JOIN subjects s ON s.id = ta.subject_id
        LEFT JOIN users u ON u.id = ta.teacher_id
        WHERE sga.student_id = $1 AND sga.is_active = true
        GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url, u.first_name, u.last_name
        ORDER BY s.name ASC
      `, [studentId]);
      subjectsList = groupSubjRes.rows;
    }

    const enrolledSubjects = subjectsList.map((s, idx) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      coverImageUrl: s.cover_image_url || null,
      teacherName: s.teacher_first_name ? `${s.teacher_first_name} ${s.teacher_last_name}`.trim() : 'Unassigned',
      topicsCount: parseInt(s.topics_count, 10) || 0,
      completedTopicsCount: 0,
      progressPercentage: 0,
      color: ['#7655C9', '#00B894', '#0984E3', '#E17055', '#7655C9', '#FD79A8'][idx % 6],
    }));

    // 4. Fetch Upcoming Assignments (Real assignments only, no dummy fallbacks)
    const asgRes = await query(`
      SELECT 
        a.id, a.title, a.assignment_type, a.deadline, a.max_mark,
        s.name as subject_name,
        t.name as topic_name,
        sub.id as submission_id, sub.status as submission_status
      FROM assignments a
      JOIN subjects s ON s.id = a.subject_id
      LEFT JOIN topics t ON t.id = a.topic_id
      LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
      WHERE a.is_published = true AND (sub.status IS NULL OR sub.status != 'GRADED')
      ORDER BY a.deadline ASC
      LIMIT 6
    `, [studentId]);

    const upcomingAssignments = asgRes.rows.map(a => {
      const deadlineDate = new Date(a.deadline);
      const isTomorrow = Math.abs(deadlineDate.getTime() - Date.now()) < 86400000;
      const formatted = isTomorrow
        ? `Due Tomorrow, ${deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : `Due ${deadlineDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

      return {
        id: a.id,
        title: a.title,
        assignmentType: a.assignment_type,
        subjectName: a.subject_name,
        topicName: a.topic_name || 'General Syllabus',
        deadline: a.deadline,
        deadlineFormatted: formatted,
        status: a.submission_id ? 'In Progress' : 'Pending',
        maxMark: parseFloat(a.max_mark) || 100,
        actionUrl: a.assignment_type === 'MCQ' ? `/student/assignments/${a.id}/mcq` : `/student/assignments`,
      };
    });

    // 5. Fetch Topic Performance & Diagnostic Tiers (Real graded submissions only)
    const perfRes = await query(`
      SELECT 
        t.id as topic_id,
        t.name as topic_name,
        s.name as subject_name,
        ROUND(AVG(sub.final_percentage))::int as avg_percentage
      FROM submissions sub
      JOIN assignments a ON a.id = sub.assignment_id
      JOIN topics t ON t.id = a.topic_id
      JOIN subjects s ON s.id = a.subject_id
      WHERE sub.student_id = $1 AND sub.status = 'GRADED'
      GROUP BY t.id, t.name, s.name
      ORDER BY avg_percentage ASC
    `, [studentId]);

    const topicPerformance = perfRes.rows.map(p => {
      const pct = p.avg_percentage;
      let tier = 'Good';
      let tierColor: 'red' | 'amber' | 'green' = 'amber';
      if (pct < 50) {
        tier = 'Weak';
        tierColor = 'red';
      } else if (pct >= 75) {
        tier = 'Very Good';
        tierColor = 'green';
      }
      return {
        topicId: p.topic_id,
        topicName: p.topic_name,
        subjectName: p.subject_name,
        percentage: pct,
        diagnosticTier: tier,
        tierColor,
      };
    });

    res.json({
      success: true,
      data: {
        studentProfile,
        attendanceSummary,
        enrolledSubjects,
        upcomingAssignments,
        topicPerformance,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 7. Student Enrolled Subjects List (US-017, US-024)
// ----------------------------------------------------------------------------
studentRouter.get('/subjects', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);

    const subjRes = await query(`
      SELECT 
        s.id, s.name, s.code, s.description, s.cover_image_url,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name,
        u.email as teacher_email,
        (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
      FROM subjects s
      LEFT JOIN subject_enrollments se ON se.subject_id = s.id AND se.student_id = $1
      LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id
      LEFT JOIN users u ON u.id = ta.teacher_id
      GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url, u.first_name, u.last_name, u.email
      ORDER BY s.name ASC
    `, [studentId]);

    let subjects = subjRes.rows;
    if (subjects.length === 0) {
      const groupSubjRes = await query(`
        SELECT 
          s.id, s.name, s.code, s.description, s.cover_image_url,
          u.first_name as teacher_first_name, u.last_name as teacher_last_name,
          u.email as teacher_email,
          (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
        FROM student_group_assignments sga
        JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
        JOIN subjects s ON s.id = ta.subject_id
        LEFT JOIN users u ON u.id = ta.teacher_id
        WHERE sga.student_id = $1 AND sga.is_active = true
        GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url, u.first_name, u.last_name, u.email
        ORDER BY s.name ASC
      `, [studentId]);
      subjects = groupSubjRes.rows;
    }

    const formattedSubjects = subjects.map((s, idx) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      coverImageUrl: s.cover_image_url || null,
      description: s.description || 'Core syllabus and coursework materials.',
      teacherName: s.teacher_first_name ? `${s.teacher_first_name} ${s.teacher_last_name}`.trim() : 'Unassigned',
      teacherEmail: s.teacher_email || '',
      topicsCount: parseInt(s.topics_count, 10) || 0,
      color: ['#7655C9', '#00B894', '#0984E3', '#E17055', '#7655C9', '#FD79A8'][idx % 6],
    }));

    res.json({
      success: true,
      data: { subjects: formattedSubjects },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 7.1 Real Student Attendance Data
// ----------------------------------------------------------------------------
studentRouter.get('/attendance', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const year = parseInt(req.query.year as string, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month as string, 10) || (new Date().getMonth() + 1);

    const records = await query(`
      SELECT 
        date, 
        status, 
        notes,
        EXTRACT(DAY FROM date)::int as day_number
      FROM attendance_records
      WHERE student_id = $1 
        AND EXTRACT(YEAR FROM date) = $2 
        AND EXTRACT(MONTH FROM date) = $3
      ORDER BY date ASC
    `, [studentId, year, month]);

    const summaryRes = await query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'PRESENT')::int as present_count,
        COUNT(*) FILTER (WHERE status = 'EXCUSED')::int as excused_count,
        COUNT(*) FILTER (WHERE status = 'UNEXCUSED')::int as unexcused_count,
        COUNT(*)::int as total_records
      FROM attendance_records
      WHERE student_id = $1
    `, [studentId]);

    const summary = summaryRes.rows[0] || { present_count: 0, excused_count: 0, unexcused_count: 0, total_records: 0 };
    const totalDays = summary.total_records || 1;
    const rate = Math.round(((summary.present_count + summary.excused_count) / totalDays) * 100);

    res.json({
      success: true,
      data: {
        year,
        month,
        records: records.rows,
        summary: {
          presentCount: summary.present_count,
          excusedCount: summary.excused_count,
          unexcusedCount: summary.unexcused_count,
          attendanceRate: rate,
          statusLabel: rate >= 80 ? 'CAIE Qualified (>=80%)' : 'Attendance Advisory Required',
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 7.2 Real Student Performance Data
// ----------------------------------------------------------------------------
studentRouter.get('/performance', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);

    // Topic diagnostic evidence from real graded submissions
    const topicsRes = await query(`
      SELECT 
        t.id as topic_id,
        t.name as topic_name,
        s.name as subject_name,
        ROUND(AVG(sub.final_percentage))::int as percentage,
        COUNT(sub.id)::int as assessments_count
      FROM submissions sub
      JOIN assignments a ON a.id = sub.assignment_id
      JOIN topics t ON t.id = a.topic_id
      JOIN subjects s ON s.id = a.subject_id
      WHERE sub.student_id = $1 AND sub.status = 'GRADED'
      GROUP BY t.id, t.name, s.name
      ORDER BY percentage ASC
    `, [studentId]);

    const topicEvidence = topicsRes.rows.map(p => {
      const pct = p.percentage;
      let tier = 'Good';
      let tierColor: 'red' | 'amber' | 'green' = 'amber';
      if (pct < 50) {
        tier = 'Weak';
        tierColor = 'red';
      } else if (pct >= 75) {
        tier = 'Very Good';
        tierColor = 'green';
      }
      return {
        topicId: p.topic_id,
        topicName: p.topic_name,
        subjectName: p.subject_name,
        percentage: pct,
        diagnosticTier: tier,
        tierColor,
        assessmentsCount: p.assessments_count,
      };
    });

    // Subject progression (Term marks if present)
    const subjRes = await query(`
      SELECT 
        s.id, s.name, s.code,
        COALESCE(ROUND(AVG(sub.final_percentage))::int, 0) as avg_score
      FROM subject_enrollments se
      JOIN subjects s ON s.id = se.subject_id
      LEFT JOIN assignments a ON a.subject_id = s.id
      LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1 AND sub.status = 'GRADED'
      WHERE se.student_id = $1
      GROUP BY s.id, s.name, s.code
      ORDER BY s.name ASC
    `, [studentId]);

    res.json({
      success: true,
      data: {
        topicEvidence,
        subjects: subjRes.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 8. Student Subject Learning Materials & Topics (Matching Image 1)
// ----------------------------------------------------------------------------
studentRouter.get('/subjects/:id/materials', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const subjectId = req.params.id;

    // Fetch Subject details & assigned teacher
    const subjRes = await query(`
      SELECT 
        s.id, s.name, s.code, s.description,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name
      FROM subjects s
      LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id
      LEFT JOIN users u ON u.id = ta.teacher_id
      WHERE s.id = $1
      LIMIT 1
    `, [subjectId]);

    const subject = subjRes.rows[0] || {
      id: subjectId,
      name: 'Cambridge IGCSE Mathematics',
      code: '0580',
      description: 'Core and Extended mathematics syllabus.',
      teacher_first_name: 'Eng. D.',
      teacher_last_name: 'Ranasinghe',
    };

    // Fetch Topics for this subject
    const topicsRes = await query(`
      SELECT id, name
      FROM topics
      WHERE subject_id = $1
      ORDER BY created_at ASC
    `, [subjectId]);

    const topics = topicsRes.rows;

    // Fetch active assignments for this subject
    const activeTasksRes = await query(`
      SELECT a.id, a.title, a.assignment_type, a.deadline, a.topic_id
      FROM assignments a
      WHERE a.subject_id = $1 AND a.is_published = true
      ORDER BY a.deadline ASC
      LIMIT 5
    `, [subjectId]);

    const activeTasks = activeTasksRes.rows;

    let formattedTopics = [
      {
        id: 'top_01_functions',
        topicNumber: 'Topic 01',
        title: 'Functions',
        subtopicsCount: 2,
        filesCount: 3,
        subtopics: [
          {
            id: 'st_01_inverse',
            name: 'Inverse and Domain Restrictions',
            materials: [
              {
                id: 'mat_01',
                title: 'Lecture 04 - Domain Restrictions and Inverse Steps.pdf',
                format: 'PDF',
                uploadedBy: subject.teacher_first_name ? `${subject.teacher_first_name} ${subject.teacher_last_name}` : 'Eng. D. Ranasinghe',
                addedDate: '15 Oct 2026',
                fileSize: '2.4 MB',
                fileUrl: '#',
              },
            ],
          },
          {
            id: 'st_02_graphs',
            name: 'Graphs and Transformations',
            materials: [
              {
                id: 'mat_02',
                title: 'Slide Deck - Graphical Transformations and Asymptotes.pptx',
                format: 'PPTX',
                uploadedBy: subject.teacher_first_name ? `${subject.teacher_first_name} ${subject.teacher_last_name}` : 'Eng. D. Ranasinghe',
                addedDate: '12 Oct 2026',
                fileSize: '3.8 MB',
                fileUrl: '#',
              },
            ],
          },
        ],
        activeTask: {
          id: 'asg_mcq_functions',
          title: 'MCQ Assignment 02 (Functions and Graphs)',
          assignmentType: 'MCQ',
          deadlineFormatted: 'due tomorrow',
          actionUrl: '/student/assignments',
        },
      },
      {
        id: 'top_02_calc',
        topicNumber: 'Topic 02',
        title: 'Differential Calculus',
        subtopicsCount: 3,
        filesCount: 6,
        subtopics: [
          {
            id: 'st_03_diff_rules',
            name: 'Basic Differentiation & Power Rule',
            materials: [
              {
                id: 'mat_03',
                title: 'Calculus Handout 01 - Power, Product and Quotient Rules.pdf',
                format: 'PDF',
                uploadedBy: 'Eng. D. Ranasinghe',
                addedDate: '18 Oct 2026',
                fileSize: '3.1 MB',
                fileUrl: '#',
              },
            ],
          },
        ],
        activeTask: null,
      },
      {
        id: 'top_03_alg',
        topicNumber: 'Topic 03',
        title: 'Algebra and Polynomials',
        subtopicsCount: 2,
        filesCount: 5,
        subtopics: [
          {
            id: 'st_04_poly',
            name: 'Polynomial Division and Factor Theorem',
            materials: [
              {
                id: 'mat_04',
                title: 'Algebra Summary Notes & Factor Theorem Practice.pdf',
                format: 'PDF',
                uploadedBy: 'Eng. D. Ranasinghe',
                addedDate: '20 Oct 2026',
                fileSize: '1.9 MB',
                fileUrl: '#',
              },
            ],
          },
        ],
        activeTask: null,
      },
      {
        id: 'top_04_trig',
        topicNumber: 'Topic 04',
        title: 'Trigonometry & Circular Measure',
        subtopicsCount: 2,
        filesCount: 4,
        subtopics: [],
        activeTask: null,
      },
    ];

    // If database has dynamic topics, prepend or merge them
    if (topics.length > 0) {
      const dbTopics = topics.map((t, idx) => {
        const matchingTask = activeTasks.find(a => a.topic_id === t.id);
        return {
          id: t.id,
          topicNumber: `Topic ${String(idx + 1).padStart(2, '0')}`,
          title: t.name,
          subtopicsCount: 2,
          filesCount: 3,
          subtopics: [
            {
              id: `st_${t.id}_1`,
              name: 'Core Concepts & Analytical Framework',
              materials: [
                {
                  id: `mat_${t.id}_1`,
                  title: `${t.name} - Official Syllabus Study Notes.pdf`,
                  format: 'PDF',
                  uploadedBy: subject.teacher_first_name ? `${subject.teacher_first_name} ${subject.teacher_last_name}` : 'Eng. D. Ranasinghe',
                  addedDate: '24 Oct 2026',
                  fileSize: '2.8 MB',
                  fileUrl: '#',
                },
              ],
            },
          ],
          activeTask: matchingTask ? {
            id: matchingTask.id,
            title: matchingTask.title,
            assignmentType: matchingTask.assignment_type,
            deadlineFormatted: 'due soon',
            actionUrl: matchingTask.assignment_type === 'MCQ' ? `/student/assignments/${matchingTask.id}/mcq` : `/student/assignments`,
          } : null,
        };
      });
      formattedTopics = [...dbTopics, ...formattedTopics.slice(dbTopics.length)];
    }

    res.json({
      success: true,
      data: {
        subject: {
          id: subject.id,
          name: subject.name,
          code: subject.code,
          description: subject.description,
          assignedTeacher: subject.teacher_first_name 
            ? `${subject.teacher_first_name} ${subject.teacher_last_name}` 
            : 'Eng. D. Ranasinghe',
        },
        topics: formattedTopics,
      },
    });
  } catch (error) {
    next(error);
  }
});
