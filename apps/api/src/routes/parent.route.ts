import { Router, Request, Response } from 'express';
import { query } from '../db';
import {
  APIResponse,
  User,
  ParentChildOverview,
  AttendanceSummary,
  AttendanceRecord,
  TopicPerformanceResult,
  PhysicalExamMark,
  TermAcademicReport,
} from '@lpf/shared';

export const parentRouter = Router();

// Demo data for parent children
const mockChildren: User[] = [
  {
    id: 'student-sahan-001',
    email: 'sahan.navoda@lpf-student.lk',
    firstName: 'Sahan',
    lastName: 'Navoda',
    role: 'STUDENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00Z',
  },
  {
    id: 'student-kavindi-002',
    email: 'kavindi.navoda@lpf-student.lk',
    firstName: 'Kavindi',
    lastName: 'Navoda',
    role: 'STUDENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00Z',
  },
];

const mockTopicPerformance: Record<string, TopicPerformanceResult[]> = {
  'student-sahan-001': [
    {
      topicId: 'top-1',
      topicName: "Newton's Laws of Motion",
      subjectId: 'sub-phy',
      subjectName: 'Physics',
      averagePercentage: 84.0,
      category: 'Very Good',
      totalAssessmentsEvaluated: 3,
    },
    {
      topicId: 'top-2',
      topicName: 'Quadratic Equations',
      subjectId: 'sub-math',
      subjectName: 'Mathematics',
      averagePercentage: 68.5,
      category: 'Good',
      totalAssessmentsEvaluated: 2,
    },
    {
      topicId: 'top-3',
      topicName: 'Chemical Bonding & Structure',
      subjectId: 'sub-chem',
      subjectName: 'Chemistry',
      averagePercentage: 42.0,
      category: 'Weak',
      totalAssessmentsEvaluated: 2,
    },
  ],
  'student-kavindi-002': [
    {
      topicId: 'top-4',
      topicName: 'Photosynthesis & Plant Biology',
      subjectId: 'sub-sci',
      subjectName: 'Science',
      averagePercentage: 91.0,
      category: 'Very Good',
      totalAssessmentsEvaluated: 4,
    },
    {
      topicId: 'top-5',
      topicName: 'Fractions and Percentages',
      subjectId: 'sub-math7',
      subjectName: 'Mathematics',
      averagePercentage: 74.0,
      category: 'Good',
      totalAssessmentsEvaluated: 3,
    },
  ],
};

const mockPhysicalMarks: Record<string, PhysicalExamMark[]> = {
  'student-sahan-001': [
    {
      id: 'mark-1',
      academicYearId: 'ay-2026',
      academicTermId: 'term-1',
      academicGroupId: 'grp-10a',
      subjectId: 'sub-phy',
      studentId: 'student-sahan-001',
      subjectName: 'Physics (Written)',
      marksObtained: 82,
      maxMarks: 100,
    },
    {
      id: 'mark-2',
      academicYearId: 'ay-2026',
      academicTermId: 'term-1',
      academicGroupId: 'grp-10a',
      subjectId: 'sub-math',
      studentId: 'student-sahan-001',
      subjectName: 'Mathematics (Written)',
      marksObtained: 76,
      maxMarks: 100,
    },
    {
      id: 'mark-3',
      academicYearId: 'ay-2026',
      academicTermId: 'term-1',
      academicGroupId: 'grp-10a',
      subjectId: 'sub-chem',
      studentId: 'student-sahan-001',
      subjectName: 'Chemistry (Written)',
      marksObtained: 58,
      maxMarks: 100,
    },
  ],
  'student-kavindi-002': [
    {
      id: 'mark-4',
      academicYearId: 'ay-2026',
      academicTermId: 'term-1',
      academicGroupId: 'grp-7b',
      subjectId: 'sub-sci',
      studentId: 'student-kavindi-002',
      subjectName: 'Science (Written)',
      marksObtained: 89,
      maxMarks: 100,
    },
    {
      id: 'mark-5',
      academicYearId: 'ay-2026',
      academicTermId: 'term-1',
      academicGroupId: 'grp-7b',
      subjectId: 'sub-math7',
      studentId: 'student-kavindi-002',
      subjectName: 'Mathematics (Written)',
      marksObtained: 79,
      maxMarks: 100,
    },
  ],
};

const mockRecentLogs: Record<string, AttendanceRecord[]> = {
  'student-sahan-001': [
    { id: 'att-1', studentId: 'student-sahan-001', date: '2026-10-20', status: 'PRESENT', source: 'RFID', readerId: 'GATE_01_IN', tapTime: '07:42:15' },
    { id: 'att-2', studentId: 'student-sahan-001', date: '2026-10-19', status: 'PRESENT', source: 'RFID', readerId: 'GATE_01_IN', tapTime: '07:48:00' },
    { id: 'att-3', studentId: 'student-sahan-001', date: '2026-10-18', status: 'PRESENT', source: 'RFID', readerId: 'GATE_02_IN', tapTime: '07:35:10' },
    { id: 'att-4', studentId: 'student-sahan-001', date: '2026-10-17', status: 'ABSENT', source: 'MANUAL' },
    { id: 'att-5', studentId: 'student-sahan-001', date: '2026-10-16', status: 'PRESENT', source: 'RFID', readerId: 'GATE_01_IN', tapTime: '07:51:22' },
  ],
  'student-kavindi-002': [
    { id: 'att-k1', studentId: 'student-kavindi-002', date: '2026-10-20', status: 'PRESENT', source: 'RFID', readerId: 'GATE_01_IN', tapTime: '07:44:02' },
    { id: 'att-k2', studentId: 'student-kavindi-002', date: '2026-10-19', status: 'PRESENT', source: 'RFID', readerId: 'GATE_01_IN', tapTime: '07:49:15' },
    { id: 'att-k3', studentId: 'student-kavindi-002', date: '2026-10-18', status: 'PRESENT', source: 'RFID', readerId: 'GATE_01_IN', tapTime: '07:36:20' },
  ],
};

/**
 * US-079: Linked children list for parent portal
 * GET /api/v1/parent/children
 */
parentRouter.get('/children', async (req: Request, res: Response<APIResponse<User[]>>) => {
  try {
    const parentId = 'parent-navoda-001';
    let children: User[] = [];

    try {
      const dbRes = await query(
        `SELECT u.id, u.email, u.first_name AS "firstName", u.last_name AS "lastName", u.role, u.is_active AS "isActive", u.created_at AS "createdAt"
         FROM parent_student_links psl
         JOIN users u ON u.id = psl.student_id
         WHERE psl.parent_id = $1`,
        [parentId]
      );
      children = dbRes.rows;
    } catch {
      // Fallback
      children = mockChildren;
    }

    if (children.length === 0) {
      children = mockChildren;
    }

    res.status(200).json({
      success: true,
      data: children,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: { code: 'CHILDREN_FETCH_ERROR', message: err.message },
    });
  }
});

/**
 * US-080 to US-085: Child Academic Overview (Attendance, Marks, Reports)
 * GET /api/v1/parent/child/:studentId/overview
 */
parentRouter.get('/child/:studentId/overview', async (req: Request, res: Response<APIResponse<ParentChildOverview>>) => {
  const { studentId } = req.params;

  const student = mockChildren.find((c) => c.id === studentId) || mockChildren[0];
  const isKavindi = student.id === 'student-kavindi-002';

  const presentDays = isKavindi ? 51 : 49;
  const totalDays = 52;
  const absentDays = totalDays - presentDays;
  const percentage = Number(((presentDays / totalDays) * 100).toFixed(1));

  const attendance: AttendanceSummary = {
    studentId: student.id,
    presentDays,
    absentDays,
    totalDays,
    percentage,
  };

  const recentAttendanceLogs = mockRecentLogs[student.id] || mockRecentLogs['student-sahan-001'];
  const topicPerformance = mockTopicPerformance[student.id] || mockTopicPerformance['student-sahan-001'];
  const physicalExamMarks = mockPhysicalMarks[student.id] || mockPhysicalMarks['student-sahan-001'];

  const termReport: TermAcademicReport = {
    id: `rep-${student.id}-2026-term1`,
    academicYearId: '2026',
    academicTermId: 'Term 1',
    studentId: student.id,
    instituteSettings: {
      id: 'inst-1',
      name: 'LPF Academy',
      address: 'No. 23, IntelliLearn Boulevard, Colombo',
      telephone: '+94 11 234 5678',
      email: 'info@lpf-academy.lk',
    },
    student,
    academicGroup: {
      id: isKavindi ? 'grp-7b' : 'grp-10a',
      academicLevelId: isKavindi ? 'lvl-7' : 'lvl-10',
      customName: isKavindi ? 'Grade 7-B' : 'Grade 10-A',
    },
    subjects: physicalExamMarks.map((m) => ({
      subjectName: m.subjectName || 'Subject',
      physicalExamMark: m.marksObtained,
      assignmentAverageMark: m.marksObtained + 2,
    })),
    attendance,
    generatedAt: '2026-10-15T10:00:00Z',
  };

  const overview: ParentChildOverview = {
    student,
    academicGroupName: isKavindi ? 'Grade 7-B' : 'Grade 10-A',
    attendance,
    recentAttendanceLogs,
    topicPerformance,
    physicalExamMarks,
    termReports: [termReport],
  };

  res.status(200).json({
    success: true,
    data: overview,
  });
});

/**
 * GET /api/v1/parent/child/:studentId/report/:termId
 * Full term academic report download payload
 */
parentRouter.get('/child/:studentId/report/:termId', (req: Request, res: Response<APIResponse<any>>) => {
  const { studentId, termId } = req.params;
  const student = mockChildren.find((c) => c.id === studentId) || mockChildren[0];

  res.status(200).json({
    success: true,
    data: {
      reportId: `REP-${student.id.toUpperCase()}-${termId}`,
      studentName: `${student.firstName} ${student.lastName}`,
      term: termId,
      academicYear: '2026',
      overallGrade: 'A (Distinction)',
      overallPercentage: 78.4,
      attendancePercentage: 94.2,
      principalRemark: 'Exemplary academic effort and consistent daily punctuality. Keep up the high standard.',
      issuedDate: 'October 15, 2026',
    },
  });
});
