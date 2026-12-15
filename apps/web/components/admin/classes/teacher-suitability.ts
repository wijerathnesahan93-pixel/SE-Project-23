/**
 * Cambridge Stage & Teacher Suitability Engine for Frontend Admin Modals
 */

import {
  checkTeacherSuitability,
  getSubjectDiscipline,
  resolveKeyStageFromStage,
  STAGE_TO_KEY_STAGE,
} from '@lpf/shared';
import { CambridgeStage } from './types';

export interface TeacherOption {
  id: string;
  name: string;
  email: string;
  specializationSubjectId?: string | null;
  specializationName?: string | null;
  specializationCode?: string | null;
}

export const STAGE_KEY_MAP: Record<string, string> = STAGE_TO_KEY_STAGE;

export const STAGE_LABELS: Record<
  CambridgeStage,
  { title: string; subtitle: string; keyStage: string }
> = {
  EARLY_YEARS: {
    title: 'Cambridge Early Years',
    subtitle: 'Ages 3–6 (EY)',
    keyStage: 'EY',
  },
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
  UPPER_SECONDARY: {
    title: 'Cambridge Upper Secondary / IGCSE / O Level',
    subtitle: 'Years 10–11 (Ages 14–16)',
    keyStage: 'KS4',
  },
  IGCSE: {
    title: 'Cambridge Upper Secondary / IGCSE',
    subtitle: 'Years 10–11 (Ages 14–16)',
    keyStage: 'KS4',
  },
  O_LEVEL: {
    title: 'Cambridge O Level',
    subtitle: 'Years 10–11 (Ages 14–16)',
    keyStage: 'KS4',
  },
  ADVANCED: {
    title: 'Cambridge Advanced / Sixth Form',
    subtitle: 'Years 12–13 (Ages 16–19)',
    keyStage: 'KS5',
  },
  AS_LEVEL: {
    title: 'Cambridge International AS Level',
    subtitle: 'Year 12 (Ages 16–17)',
    keyStage: 'KS5',
  },
  A_LEVEL: {
    title: 'Cambridge International A Level',
    subtitle: 'Years 12–13 (Ages 16–19)',
    keyStage: 'KS5',
  },
};

/**
 * Determine the exact Cambridge Stage key used in UI tabs ('PRIMARY' | 'LOWER_SECONDARY' | 'IGCSE' | 'ADVANCED')
 */
export function resolveCambridgeStage(
  stage?: string | null,
  cohortName?: string | null,
  classCode?: string | null,
  yearGroup?: string | null
): 'PRIMARY' | 'LOWER_SECONDARY' | 'IGCSE' | 'ADVANCED' {
  const keyStage = resolveKeyStageFromStage(stage);
  if (keyStage === 'KS1_KS2') return 'PRIMARY';
  if (keyStage === 'KS3') return 'LOWER_SECONDARY';
  if (keyStage === 'KS4') return 'IGCSE';
  if (keyStage === 'KS5') return 'ADVANCED';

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
  return getSubjectDiscipline(name);
}

export function checkSuitability(
  teacher: TeacherOption,
  targetSubjectName: string,
  targetSubjectId?: string
): { isSuitable: boolean; isExact: boolean; badgeText: string; badgeColor: string; reason?: string } {
  const res = checkTeacherSuitability(
    {
      id: teacher.id,
      name: teacher.name,
      email: teacher.email,
      specialization_subject_id: teacher.specializationSubjectId,
      spec_name: teacher.specializationName,
      spec_code: teacher.specializationCode,
    },
    {
      id: targetSubjectId || '',
      name: targetSubjectName,
    }
  );

  if (!teacher.specializationSubjectId || !teacher.specializationName) {
    return {
      isSuitable: true,
      isExact: false,
      badgeText: 'General Faculty',
      badgeColor: 'bg-gray-50 text-gray-700 border-gray-200',
    };
  }

  if (res.isExactMatch) {
    return {
      isSuitable: true,
      isExact: true,
      badgeText: 'Exact Specialist',
      badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }

  if (res.isSuitable) {
    return {
      isSuitable: true,
      isExact: false,
      badgeText: `Qualified (${res.discipline})`,
      badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    };
  }

  return {
    isSuitable: false,
    isExact: false,
    badgeText: `Specializes in ${teacher.specializationName} (Unsuitable)`,
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    reason: res.reason,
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
