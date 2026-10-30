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
