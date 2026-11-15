/**
 * Teacher Suitability Evaluation for Frontend Admin Modals
 */

export interface TeacherOption {
  id: string;
  name: string;
  email: string;
  specializationSubjectId?: string | null;
  specializationName?: string | null;
  specializationCode?: string | null;
}

export function getDiscipline(name: string): string {
  const s = name.toLowerCase();
  if (s.includes('comput') || s.includes('robot') || s.includes('technology') || s.includes('ai')) return 'Computing & ICT';
  if (s.includes('math') || s.includes('algebra') || s.includes('calculus') || s.includes('mechanics') || s.includes('statistic')) return 'Mathematics';
  if (s.includes('physic') || s.includes('chemist')) return 'Physical Sciences';
  if (s.includes('biolog') || s.includes('medical') || s.includes('life science')) return 'Biological Sciences';
  if (s.includes('science')) return 'General Science';
  if (s.includes('english') || s.includes('language') || s.includes('literature') || s.includes('french') || s.includes('spanish') || s.includes('sinhala') || s.includes('tamil')) return 'Languages & Literature';
  if (s.includes('business') || s.includes('econom') || s.includes('account') || s.includes('commerce')) return 'Business & Commerce';
  if (s.includes('global') || s.includes('history') || s.includes('geography') || s.includes('humanities')) return 'Humanities';
  return 'General Academic';
}

export function checkSuitability(
  teacher: TeacherOption,
  targetSubjectName: string,
  targetSubjectId?: string
): { isSuitable: boolean; isExact: boolean; badgeText: string; badgeColor: string; reason?: string } {
  if (!teacher.specializationSubjectId || !teacher.specializationName) {
    return {
      isSuitable: true,
      isExact: false,
      badgeText: 'General Faculty',
      badgeColor: 'bg-gray-50 text-gray-700 border-gray-200',
    };
  }

  if (targetSubjectId && teacher.specializationSubjectId === targetSubjectId) {
    return {
      isSuitable: true,
      isExact: true,
      badgeText: 'Exact Specialist',
      badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }

  const specDisc = getDiscipline(teacher.specializationName);
  const targetDisc = getDiscipline(targetSubjectName);

  if (
    specDisc === targetDisc ||
    (specDisc === 'General Science' && (targetDisc === 'Physical Sciences' || targetDisc === 'Biological Sciences')) ||
    (targetDisc === 'General Science' && (specDisc === 'Physical Sciences' || specDisc === 'Biological Sciences')) ||
    (specDisc === 'Computing & ICT' && targetDisc === 'Mathematics') ||
    (specDisc === 'Mathematics' && targetDisc === 'Computing & ICT')
  ) {
    return {
      isSuitable: true,
      isExact: false,
      badgeText: `Qualified (${specDisc})`,
      badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    };
  }

  return {
    isSuitable: false,
    isExact: false,
    badgeText: `Specializes in ${teacher.specializationName} (Unsuitable)`,
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    reason: `Teacher ${teacher.name} specializes in "${teacher.specializationName}" and is not qualified to teach "${targetSubjectName}".`,
  };
}
