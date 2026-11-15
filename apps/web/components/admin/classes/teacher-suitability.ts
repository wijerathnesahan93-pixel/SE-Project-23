/**
 * Cambridge Stage & Teacher Suitability Engine for Frontend Admin Modals
 */

import { CambridgeStage } from './types';

export interface TeacherOption {
  id: string;
  name: string;
  email: string;
  specializationSubjectId?: string | null;
  specializationName?: string | null;
  specializationCode?: string | null;
}

export const STAGE_KEY_MAP: Record<CambridgeStage, string> = {
  PRIMARY: 'KS1_KS2',
  LOWER_SECONDARY: 'KS3',
  IGCSE: 'KS4',
  ADVANCED: 'KS5',
};

export const STAGE_LABELS: Record<CambridgeStage, { title: string; subtitle: string; keyStage: string }> = {
  PRIMARY: {
    title: 'Cambridge Primary',
    subtitle: 'Years 1–6 (Ages 5–11)',
    keyStage: 'KS1_KS2',
  },
  LOWER_SECONDARY: {
    title: 'Cambridge Lower Secondary',
    subtitle: 'Years 7–9 (Ages 11–14)',
    keyStage: 'KS3',
  },
  IGCSE: {
    title: 'Cambridge Upper Secondary / IGCSE',
    subtitle: 'Years 10–11 (Ages 14–16)',
    keyStage: 'KS4',
  },
  ADVANCED: {
    title: 'Cambridge Advanced / Sixth Form',
    subtitle: 'Years 12–13 (Ages 16–19)',
    keyStage: 'KS5',
  },
};

/**
 * Determine the exact Cambridge Stage of a cohort from any available signal
 */
export function resolveCambridgeStage(
  stage?: string | null,
  cohortName?: string | null,
  classCode?: string | null,
  yearGroup?: string | null
): CambridgeStage {
  const norm = (stage || '').toUpperCase().trim();
  if (norm === 'PRIMARY' || norm === 'KS1_KS2') return 'PRIMARY';
  if (norm === 'LOWER_SECONDARY' || norm === 'KS3') return 'LOWER_SECONDARY';
  if (norm === 'IGCSE' || norm === 'KS4' || norm === 'UPPER_SECONDARY') return 'IGCSE';
  if (norm === 'ADVANCED' || norm === 'KS5' || norm === 'SIXTH_FORM') return 'ADVANCED';

  const combined = `${cohortName || ''} ${classCode || ''} ${yearGroup || ''}`.toUpperCase();
  if (
    combined.includes('(PRI)') ||
    combined.includes('-PRI-') ||
    combined.includes('PRIMARY') ||
    combined.includes('YEAR 1') ||
    combined.includes('YEAR 2') ||
    combined.includes('YEAR 3') ||
    combined.includes('YEAR 4') ||
    combined.includes('YEAR 5') ||
    combined.includes('YEAR 6')
  ) {
    return 'PRIMARY';
  }
  if (
    combined.includes('(LS)') ||
    combined.includes('-LS-') ||
    combined.includes('LOWER') ||
    combined.includes('YEAR 7') ||
    combined.includes('YEAR 8') ||
    combined.includes('YEAR 9')
  ) {
    return 'LOWER_SECONDARY';
  }
  if (
    combined.includes('(AL)') ||
    combined.includes('-AL-') ||
    combined.includes('ADVANCED') ||
    combined.includes('SIXTH') ||
    combined.includes('YEAR 12') ||
    combined.includes('YEAR 13') ||
    combined.includes('AS LEVEL') ||
    combined.includes('A2 LEVEL')
  ) {
    return 'ADVANCED';
  }
  if (
    combined.includes('IGCSE') ||
    combined.includes('YEAR 10') ||
    combined.includes('YEAR 11') ||
    combined.includes('OL') ||
    combined.includes('O LEVEL')
  ) {
    return 'IGCSE';
  }
  return 'IGCSE';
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

export function getEligibleTeachers(
  teachers: TeacherOption[],
  targetSubjectName: string,
  targetSubjectId?: string
): {
  eligible: (TeacherOption & { suitability: ReturnType<typeof checkSuitability> })[];
  ineligible: (TeacherOption & { suitability: ReturnType<typeof checkSuitability> })[];
} {
  const eligible: (TeacherOption & { suitability: ReturnType<typeof checkSuitability> })[] = [];
  const ineligible: (TeacherOption & { suitability: ReturnType<typeof checkSuitability> })[] = [];

  for (const t of teachers) {
    const suit = checkSuitability(t, targetSubjectName, targetSubjectId);
    if (suit.isSuitable) {
      eligible.push({ ...t, suitability: suit });
    } else {
      ineligible.push({ ...t, suitability: suit });
    }
  }

  // Sort exact specialists first, then qualified, then general faculty
  eligible.sort((a, b) => {
    if (a.suitability.isExact && !b.suitability.isExact) return -1;
    if (!a.suitability.isExact && b.suitability.isExact) return 1;
    return a.name.localeCompare(b.name);
  });

  return { eligible, ineligible };
}
