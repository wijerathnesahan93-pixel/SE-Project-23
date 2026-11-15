/**
 * Teacher & Subject Discipline Suitability Engine
 * Ensures teachers are allocated only to subjects matching their official
 * academic specialization and Cambridge discipline domain.
 */

export interface SubjectDisciplineInfo {
  id: string;
  name: string;
  code?: string;
  key_stage?: string;
  pathway?: string;
}

export interface TeacherSpecializationInfo {
  id: string;
  name: string;
  email: string;
  specialization_subject_id?: string | null;
  spec_name?: string | null;
  spec_code?: string | null;
  spec_pathway?: string | null;
}

export type SuitabilityResult = {
  isSuitable: boolean;
  isExactMatch: boolean;
  discipline: string;
  reason?: string;
};

/** Determine the broad academic discipline of a subject */
export function getSubjectDiscipline(subjectName: string, pathway?: string | null): string {
  const s = `${subjectName} ${pathway || ''}`.toLowerCase();

  if (s.includes('comput') || s.includes('robot') || s.includes('technology') || s.includes('ai') || s.includes('software')) {
    return 'Computing & Technology';
  }
  if (s.includes('math') || s.includes('algebra') || s.includes('calculus') || s.includes('mechanics') || s.includes('statistic')) {
    return 'Mathematics';
  }
  if (s.includes('physic') || s.includes('chemist')) {
    return 'Physical Sciences';
  }
  if (s.includes('biolog') || s.includes('medical') || s.includes('life science')) {
    return 'Biological & Medical Sciences';
  }
  if (s.includes('science')) {
    return 'General Science';
  }
  if (s.includes('english') || s.includes('language') || s.includes('literature') || s.includes('french') || s.includes('spanish') || s.includes('sinhala') || s.includes('tamil')) {
    return 'Languages & Literature';
  }
  if (s.includes('business') || s.includes('econom') || s.includes('account') || s.includes('commerce')) {
    return 'Business & Commerce';
  }
  if (s.includes('global') || s.includes('history') || s.includes('geography') || s.includes('sociology') || s.includes('humanities')) {
    return 'Humanities & Social Sciences';
  }

  return 'General Academic';
}

/** Check if two disciplines are compatible for teaching */
export function areDisciplinesCompatible(discA: string, discB: string): boolean {
  if (discA === discB) return true;
  // General Science is compatible with Physical or Biological Sciences
  if (
    (discA === 'General Science' && (discB === 'Physical Sciences' || discB === 'Biological & Medical Sciences')) ||
    (discB === 'General Science' && (discA === 'Physical Sciences' || discA === 'Biological & Medical Sciences'))
  ) {
    return true;
  }
  // Computing & Mathematics have overlapping numeracy skills
  if (
    (discA === 'Computing & Technology' && discB === 'Mathematics') ||
    (discB === 'Computing & Technology' && discA === 'Mathematics')
  ) {
    return true;
  }
  return false;
}

/**
 * Evaluates whether a teacher is suitable to teach a given subject.
 */
export function checkTeacherSuitability(
  teacher: TeacherSpecializationInfo,
  targetSubject: SubjectDisciplineInfo
): SuitabilityResult {
  // 1. General faculty without assigned specialization: allowed
  if (!teacher.specialization_subject_id || !teacher.spec_name) {
    return {
      isSuitable: true,
      isExactMatch: false,
      discipline: 'General Faculty',
    };
  }

  // 2. Exact subject match
  if (teacher.specialization_subject_id === targetSubject.id) {
    return {
      isSuitable: true,
      isExactMatch: true,
      discipline: getSubjectDiscipline(targetSubject.name, targetSubject.pathway),
    };
  }

  const specDiscipline = getSubjectDiscipline(teacher.spec_name, teacher.spec_pathway);
  const targetDiscipline = getSubjectDiscipline(targetSubject.name, targetSubject.pathway);

  if (areDisciplinesCompatible(specDiscipline, targetDiscipline)) {
    return {
      isSuitable: true,
      isExactMatch: false,
      discipline: targetDiscipline,
    };
  }

  // Conflicting / Unsuitable
  return {
    isSuitable: false,
    isExactMatch: false,
    discipline: targetDiscipline,
    reason: `Teacher ${teacher.name} specializes in "${teacher.spec_name}" (${specDiscipline}) and cannot be assigned to "${targetSubject.name}" (${targetDiscipline}).`,
  };
}
