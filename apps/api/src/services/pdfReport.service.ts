export interface TermReportSubjectRow {
  name: string;
  code: string;
  courseworkMark: number | null;
  examMark: number | null;
  compositeTotal: number | null;
  grade: string;
}

export interface TermAcademicReportPdfInput {
  institute: {
    name: string;
    address?: string | null;
    telephone?: string | null;
    email?: string | null;
    signatoryName?: string | null;
    signatoryTitle?: string | null;
  };
  student: {
    fullName: string;
    studentCode: string;
    academicLevel: string;
    academicGroup: string;
  };
  term: {
    academicYearName: string;
    termName: string;
    issueDate: string;
    serialNumber: string;
  };
  subjects: TermReportSubjectRow[];
  overallAverage: number | null;
  overallGrade: string;
  standing: string;
  attendance: {
    presentDays: number;
    lateDays?: number;
    absentDays: number;
    excusedDays: number;
    totalDays: number;
    percentage: number | null;
    displayRate?: string;
  };
}

function escapePdfText(text: string): string {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a standardized, multi-section %PDF-1.4 binary for Official Term Academic Reports (US-086, US-087, US-088).
 * Strictly excludes AI Learning Assistant activity and detailed MCQ topic analytics (US-088).
 * Computes exact byte offsets for the xref table so all PDF viewers render cleanly without third-party native deps.
 */
export function generateTermAcademicReportPdf(input: TermAcademicReportPdfInput): Buffer {
  const hasNonAscii = [
    input.institute.name,
    input.institute.address,
    input.student.fullName,
    input.student.academicLevel,
    input.student.academicGroup,
    input.institute.signatoryName,
    input.institute.signatoryTitle,
    ...input.subjects.map((s) => s.name),
  ].some((val) => typeof val === 'string' && /[^\x20-\x7E]/.test(val));

  const pageOpsList: string[][] = [];
  let ops: string[] = [];

  const pushHeader = (isContinuation: boolean) => {
    ops.push('0.46 0.33 0.79 rg');
    ops.push('40 725 532 42 re f');
    ops.push('1 1 1 rg');
    ops.push('BT /F2 15 Tf 52 746 Td (' + escapePdfText(input.institute.name || 'LPF Academy') + ') Tj ET');
    ops.push(
      `BT /F1 9 Tf 52 733 Td (OFFICIAL TERM ACADEMIC REPORT${isContinuation ? ' (CONTINUED)' : ''}) Tj ET`
    );
  };

  const pushTableHeader = (yPos: number) => {
    ops.push('0.94 0.93 0.98 rg 40 ' + (yPos - 6) + ' 532 22 re f');
    ops.push('0.14 0.13 0.18 rg');
    ops.push(`BT /F2 9 Tf 46 ${yPos} Td (SUBJECT) Tj ET`);
    ops.push(`BT /F2 9 Tf 255 ${yPos} Td (CODE) Tj ET`);
    ops.push(`BT /F2 9 Tf 310 ${yPos} Td (ASSIGNMENT %) Tj ET`);
    ops.push(`BT /F2 9 Tf 395 ${yPos} Td (TERM EXAM %) Tj ET`);
    ops.push(`BT /F2 9 Tf 475 ${yPos} Td (OVERALL %) Tj ET`);
    ops.push(`BT /F2 9 Tf 538 ${yPos} Td (GRADE) Tj ET`);
  };

  const startContinuationPage = (): number => {
    pageOpsList.push(ops);
    ops = [];
    pushHeader(true);
    ops.push('0.14 0.13 0.18 rg');
    ops.push(
      `BT /F1 9 Tf 40 704 Td (Student: ${escapePdfText(input.student.fullName)}   |   ID: ${escapePdfText(input.student.studentCode)}   |   Ref: ${escapePdfText(input.term.serialNumber)}) Tj ET`
    );
    const headerY = 678;
    pushTableHeader(headerY);
    return headerY - 24;
  };

  // Page 1 header & metadata
  pushHeader(false);

  // Institute contact line below header
  ops.push('0.25 0.23 0.31 rg');
  const contactParts = [
    input.institute.address,
    input.institute.telephone ? `Tel: ${input.institute.telephone}` : null,
    input.institute.email ? `Email: ${input.institute.email}` : null,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    ops.push(
      'BT /F1 8 Tf 40 710 Td (' + escapePdfText(contactParts.join('  |  ').slice(0, 110)) + ') Tj ET'
    );
  }

  // Divider line
  ops.push('0.85 0.84 0.90 RG 1 w 40 702 m 572 702 l S');

  // Student & Term Metadata Box (separate BT/ET blocks so Td coordinates are absolute)
  ops.push('0.14 0.13 0.18 rg');
  ops.push(`BT /F2 10 Tf 40 684 Td (Student Name:) Tj ET`);
  ops.push(`BT /F1 10 Tf 125 684 Td (${escapePdfText(input.student.fullName)}) Tj ET`);
  ops.push(`BT /F2 10 Tf 330 684 Td (Student ID:) Tj ET`);
  ops.push(`BT /F1 10 Tf 410 684 Td (${escapePdfText(input.student.studentCode)}) Tj ET`);

  ops.push(`BT /F2 10 Tf 40 668 Td (Academic Level:) Tj ET`);
  ops.push(`BT /F1 10 Tf 125 668 Td (${escapePdfText(input.student.academicLevel)}) Tj ET`);
  ops.push(`BT /F2 10 Tf 330 668 Td (Class / Group:) Tj ET`);
  ops.push(`BT /F1 10 Tf 410 668 Td (${escapePdfText(input.student.academicGroup)}) Tj ET`);

  ops.push(`BT /F2 10 Tf 40 652 Td (Academic Period:) Tj ET`);
  ops.push(`BT /F1 10 Tf 125 652 Td (${escapePdfText(`${input.term.academicYearName} - ${input.term.termName}`)}) Tj ET`);
  ops.push(`BT /F2 10 Tf 330 652 Td (Issue Date:) Tj ET`);
  ops.push(`BT /F1 10 Tf 410 652 Td (${escapePdfText(input.term.issueDate)}) Tj ET`);

  ops.push(`BT /F2 9 Tf 40 636 Td (Report Reference:) Tj ET`);
  ops.push(`BT /F1 9 Tf 125 636 Td (${escapePdfText(input.term.serialNumber)}) Tj ET`);

  // Subjects Table Header
  let y = 608;
  pushTableHeader(y);
  y -= 24;

  const rows = input.subjects;
  if (rows.length === 0) {
    ops.push(`BT /F1 9 Tf 46 ${y} Td (No enrolled subject results recorded for this term.) Tj ET`);
    y -= 20;
  } else {
    for (const subj of rows) {
      if (y < 90) {
        y = startContinuationPage();
      }
      const cwText = subj.courseworkMark !== null && subj.courseworkMark !== undefined ? `${subj.courseworkMark}%` : 'N/A';
      const exText = subj.examMark !== null && subj.examMark !== undefined ? `${subj.examMark}%` : 'Pending';
      const compText = subj.compositeTotal !== null && subj.compositeTotal !== undefined ? `${subj.compositeTotal}%` : 'N/A';

      ops.push(`BT /F1 9 Tf 46 ${y} Td (${escapePdfText(subj.name.slice(0, 36))}) Tj ET`);
      ops.push(`BT /F1 9 Tf 255 ${y} Td (${escapePdfText((subj.code || '-').slice(0, 10))}) Tj ET`);
      ops.push(`BT /F1 9 Tf 325 ${y} Td (${escapePdfText(cwText)}) Tj ET`);
      ops.push(`BT /F1 9 Tf 408 ${y} Td (${escapePdfText(exText)}) Tj ET`);
      ops.push(`BT /F2 9 Tf 488 ${y} Td (${escapePdfText(compText)}) Tj ET`);
      ops.push(`BT /F2 9 Tf 545 ${y} Td (${escapePdfText(subj.grade || '-')}) Tj ET`);

      ops.push(`0.91 0.90 0.94 RG 0.5 w 40 ${y - 6} m 572 ${y - 6} l S`);
      y -= 20;
    }
  }

  // Ensure enough space for Summary + Signatory Footer (otherwise flow to a new page)
  if (y < 195) {
    pageOpsList.push(ops);
    ops = [];
    pushHeader(true);
    y = 690;
  }

  // Academic Summary & Term Attendance Section
  y -= 12;
  ops.push('0.96 0.96 0.99 rg 40 ' + (y - 42) + ' 532 54 re f');
  ops.push('0.14 0.13 0.18 rg');
  const overallAvgText =
    input.overallAverage !== null && input.overallAverage !== undefined
      ? `${input.overallAverage}%`
      : 'Pending';
  const attRateText =
    input.attendance.displayRate ||
    (input.attendance.percentage !== null && input.attendance.percentage !== undefined
      ? `${input.attendance.percentage}%`
      : 'No Data');
  const latePart =
    typeof input.attendance.lateDays === 'number' ? `   |   Late: ${input.attendance.lateDays}` : '';
  ops.push(`BT /F2 10 Tf 48 ${y - 4} Td (Term Academic Summary:) Tj ET`);
  ops.push(
    `BT /F1 10 Tf 180 ${y - 4} Td (Overall Average: ${escapePdfText(overallAvgText)}   |   Grade: ${escapePdfText(input.overallGrade)}   |   Standing: ${escapePdfText(input.standing)}) Tj ET`
  );
  ops.push(`BT /F2 10 Tf 48 ${y - 24} Td (Term Attendance Summary:) Tj ET`);
  ops.push(
    `BT /F1 10 Tf 185 ${y - 24} Td (Present: ${input.attendance.presentDays}${latePart}   |   Absent: ${input.attendance.absentDays}   |   Excused: ${input.attendance.excusedDays}   |   Total: ${input.attendance.totalDays}   |   Rate: ${escapePdfText(attRateText)}) Tj ET`
  );

  // Signatory Footer
  const sigY = Math.max(85, y - 105);
  ops.push(`0.75 0.73 0.82 RG 0.8 w 40 ${sigY + 18} m 230 ${sigY + 18} l S`);
  ops.push(
    `BT /F2 9 Tf 40 ${sigY + 4} Td (${escapePdfText(input.institute.signatoryName || 'Academic Registrar')}) Tj ET`
  );
  ops.push(
    `BT /F1 8 Tf 40 ${sigY - 8} Td (${escapePdfText(input.institute.signatoryTitle || 'Director of Academic Affairs & Examinations')}) Tj ET`
  );
  ops.push(
    `BT /F1 8 Tf 320 ${sigY - 8} Td (Generated officially by LPF IntelliLearn Academic Platform) Tj ET`
  );
  if (hasNonAscii) {
    ops.push(
      `BT /F1 7 Tf 40 ${Math.max(42, sigY - 26)} Td (Note: Non-ASCII characters were replaced for standard PDF compatibility.) Tj ET`
    );
  }

  pageOpsList.push(ops);

  // Assemble multi-page PDF object graph:
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, then (Page, Content) pairs
  const pageCount = pageOpsList.length;
  const kidsRefs: string[] = [];
  const pageAndContentObjs: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    const pageObjId = 5 + i * 2;
    const contentObjId = pageObjId + 1;
    kidsRefs.push(`${pageObjId} 0 R`);
    const streamContent = pageOpsList[i].join('\n');
    const streamByteLen = Buffer.byteLength(streamContent, 'utf-8');
    pageAndContentObjs.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObjId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>\nendobj\n`
    );
    pageAndContentObjs.push(
      `${contentObjId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`
    );
  }

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRefs.join(' ')}] /Count ${pageCount} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    ...pageAndContentObjs,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'utf-8');
}

export interface TeacherDiagnosticTopicPdfItem {
  name: string;
  masteryPercentage: number;
  diagnosticTier: string;
  studentsBelow50Count: number;
  totalStudentsAssessed: number;
  strugglingStudentNames: string[];
}

export interface TeacherDiagnosticPdfInput {
  instituteName: string;
  teacherName: string;
  subjectName: string;
  academicGroupName: string;
  generatedDate: string;
  kpis: {
    topicsAnalysed: number;
    averageMastery: number;
    weakTopicsCount: number;
    studentsNeedingSupportCount: number;
  };
  topics: TeacherDiagnosticTopicPdfItem[];
}

/**
 * Generates an official %PDF-1.4 Teacher Diagnostic Summary report (SD-04).
 */
export function generateTeacherDiagnosticSummaryPdf(input: TeacherDiagnosticPdfInput): Buffer {
  const pageOpsList: string[][] = [];
  let ops: string[] = [];

  const pushHeader = (isContinuation: boolean) => {
    ops.push('0.46 0.33 0.79 rg');
    ops.push('40 725 532 42 re f');
    ops.push('1 1 1 rg');
    ops.push(`BT /F2 14 Tf 52 746 Td (${escapePdfText(input.instituteName || 'LPF Academy')}) Tj ET`);
    ops.push(
      `BT /F1 9 Tf 52 733 Td (TEACHER DIAGNOSTIC PERFORMANCE SUMMARY${isContinuation ? ' (CONTINUED)' : ''}) Tj ET`
    );
  };

  const pushTableHeader = (yPos: number) => {
    ops.push(`0.94 0.93 0.98 rg 40 ${yPos - 6} 532 22 re f`);
    ops.push('0.14 0.13 0.18 rg');
    ops.push(`BT /F2 9 Tf 46 ${yPos} Td (SYLLABUS TOPIC) Tj ET`);
    ops.push(`BT /F2 9 Tf 235 ${yPos} Td (MASTERY %) Tj ET`);
    ops.push(`BT /F2 9 Tf 305 ${yPos} Td (DIAGNOSTIC TIER) Tj ET`);
    ops.push(`BT /F2 9 Tf 430 ${yPos} Td (BELOW 50% / TOTAL) Tj ET`);
  };

  pushHeader(false);

  ops.push('0.14 0.13 0.18 rg');
  ops.push(`BT /F2 10 Tf 40 698 Td (Teacher:) Tj ET`);
  ops.push(`BT /F1 10 Tf 110 698 Td (${escapePdfText(input.teacherName)}) Tj ET`);
  ops.push(`BT /F2 10 Tf 320 698 Td (Generated:) Tj ET`);
  ops.push(`BT /F1 10 Tf 390 698 Td (${escapePdfText(input.generatedDate)}) Tj ET`);
  ops.push(`BT /F2 10 Tf 40 682 Td (Subject:) Tj ET`);
  ops.push(`BT /F1 10 Tf 110 682 Td (${escapePdfText(input.subjectName)}) Tj ET`);
  ops.push(`BT /F2 10 Tf 320 682 Td (Cohort:) Tj ET`);
  ops.push(`BT /F1 10 Tf 390 682 Td (${escapePdfText(input.academicGroupName)}) Tj ET`);

  ops.push('0.96 0.96 0.99 rg 40 644 532 28 re f');
  ops.push('0.14 0.13 0.18 rg');
  ops.push(
    `BT /F2 9 Tf 48 655 Td (Topics: ${input.kpis.topicsAnalysed}   |   Cohort Avg Mastery: ${input.kpis.averageMastery}%   |   Weak Topics (<50%): ${input.kpis.weakTopicsCount}   |   Students Needing Support: ${input.kpis.studentsNeedingSupportCount}) Tj ET`
  );

  let y = 620;
  pushTableHeader(y);
  y -= 22;

  const topics = input.topics || [];
  if (topics.length === 0) {
    ops.push(`BT /F1 9 Tf 46 ${y} Td (No topic assessment data matches the selected filter criteria.) Tj ET`);
    y -= 20;
  } else {
    for (const t of topics) {
      if (y < 95) {
        ops.push('BT /F1 8 Tf 40 52 Td (Confidential Diagnostic Summary - Continued on next page...) Tj ET');
        pageOpsList.push(ops);
        ops = [];
        pushHeader(true);
        y = 698;
        pushTableHeader(y);
        y -= 22;
      }
      ops.push(`BT /F1 9 Tf 46 ${y} Td (${escapePdfText(t.name.slice(0, 34))}) Tj ET`);
      ops.push(`BT /F2 9 Tf 245 ${y} Td (${escapePdfText(`${t.masteryPercentage}%`)}) Tj ET`);
      ops.push(`BT /F1 9 Tf 305 ${y} Td (${escapePdfText(t.diagnosticTier.slice(0, 22))}) Tj ET`);
      ops.push(
        `BT /F1 9 Tf 450 ${y} Td (${escapePdfText(`${t.studentsBelow50Count} / ${t.totalStudentsAssessed}`)}) Tj ET`
      );
      if (t.strugglingStudentNames.length > 0 && y > 105) {
        y -= 13;
        ops.push(
          `BT /F1 8 Tf 56 ${y} Td (Priority Support: ${escapePdfText(t.strugglingStudentNames.join(', ').slice(0, 88))}) Tj ET`
        );
      }
      ops.push(`0.91 0.90 0.94 RG 0.5 w 40 ${y - 5} m 572 ${y - 5} l S`);
      y -= 18;
    }
  }

  ops.push('BT /F1 8 Tf 40 52 Td (Confidential Diagnostic Summary - Strictly scoped to assigned teacher classes & subjects.) Tj ET');
  pageOpsList.push(ops);

  const fontRegularObjNum = 3 + pageOpsList.length * 2;
  const fontBoldObjNum = fontRegularObjNum + 1;
  const pageObjNums: number[] = [];
  const pageAndStreamObjects: string[] = [];

  for (let i = 0; i < pageOpsList.length; i++) {
    const pageObjNum = 3 + i * 2;
    const contentObjNum = pageObjNum + 1;
    pageObjNums.push(pageObjNum);
    const streamContent = pageOpsList[i].join('\n');
    const streamByteLen = Buffer.byteLength(streamContent, 'utf-8');
    pageAndStreamObjects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObjNum} 0 R /Resources << /Font << /F1 ${fontRegularObjNum} 0 R /F2 ${fontBoldObjNum} 0 R >> >> >>\nendobj\n`
    );
    pageAndStreamObjects.push(
      `${contentObjNum} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`
    );
  }

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`,
    ...pageAndStreamObjects,
    `${fontRegularObjNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `${fontBoldObjNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'utf-8');
}


/**
 * Generates a fallback coursework PDF summary when legacy submission metadata lacks binary files (CQ-03).
 */
export function generateCourseworkFallbackPdf({
  studentName,
  assignmentTitle,
  fileName,
}: {
  studentName: string;
  assignmentTitle: string;
  fileName: string;
}): Buffer {
  const cleanTitle = (assignmentTitle || 'Coursework Assignment').replace(/[^a-zA-Z0-9 _\-]/g, ' ');
  const cleanStudent = (studentName || 'Student').replace(/[^a-zA-Z0-9 _\-]/g, ' ');
  const cleanName = (fileName || 'Coursework.pdf').replace(/[^a-zA-Z0-9 _\-\.]/g, '_');

  const streamBody = [
    'BT',
    '/F1 18 Tf',
    '50 720 Td',
    '(LPF IntelliLearn - Coursework Submission) Tj',
    '/F1 12 Tf',
    '0 -36 Td',
    `(Assignment: ${cleanTitle}) Tj`,
    '0 -24 Td',
    `(Student: ${cleanStudent}) Tj`,
    '0 -24 Td',
    `(File Name: ${cleanName}) Tj`,
    '0 -24 Td',
    '(Status: Coursework Submission Record) Tj',
    'ET',
  ].join('\n');
  const streamLen = Buffer.byteLength(streamBody, 'utf8');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${streamLen} >> stream\n${streamBody}\nendstream\nendobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'utf8');
}
