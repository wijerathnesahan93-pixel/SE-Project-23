import { PERFORMANCE_THRESHOLDS, TOPIC_PERFORMANCE_CATEGORIES, TopicPerformanceCategory } from './constants';

export interface DiagnosticTierResult {
  label: string;
  tier: TopicPerformanceCategory;
  color: 'green' | 'amber' | 'red';
}

/**
 * Single Source of Truth for LPF / Cambridge Topic Diagnostic Tier classification.
 * Business Rules:
 * - Very Good: 75% and above (green)
 * - Good: 50% - 74% (amber)
 * - Weak: below 50% (red)
 */
export function getDiagnosticTier(
  percentage: number,
  labelStyle: 'short' | 'long' = 'short'
): DiagnosticTierResult {
  const pct = Number(percentage) || 0;

  if (pct >= PERFORMANCE_THRESHOLDS.VERY_GOOD_MIN) {
    return {
      label: labelStyle === 'long' ? 'Very Good (75% and above)' : 'Very Good (75%+)',
      tier: TOPIC_PERFORMANCE_CATEGORIES.VERY_GOOD,
      color: 'green',
    };
  }

  if (pct >= PERFORMANCE_THRESHOLDS.GOOD_MIN) {
    return {
      label: 'Good (50% - 74%)',
      tier: TOPIC_PERFORMANCE_CATEGORIES.GOOD,
      color: 'amber',
    };
  }

  return {
    label: labelStyle === 'long' ? 'Weak (below 50%)' : 'Weak (Below 50%)',
    tier: TOPIC_PERFORMANCE_CATEGORIES.WEAK,
    color: 'red',
  };
}
