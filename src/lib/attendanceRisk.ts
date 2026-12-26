import type { RiskTier } from '@/types';

export interface EffectiveAttendanceMetrics {
  totalSessions: number;
  regularPresent: number;
  bonusLectures: number;
  effectivePresent: number;
  regularPercentage: number;
  effectivePercentage: number;
  riskTier: RiskTier;
  classesNeededFor75: number;
}

export function classifyAttendanceRisk(percentage: number, totalSessions: number): RiskTier {
  if (totalSessions === 0) return 'Safe';
  if (percentage < 65) return 'Critical';
  if (percentage < 75) return 'High';
  if (percentage < 80) return 'Medium';
  return 'Safe';
}

/**
 * Calculates consecutive attended lectures needed to reach 75% compliance:
 * (present + x) / (total + x) >= 0.75 => x >= 3 * total - 4 * present
 */
export function calculateClassesNeededFor75(effectivePresent: number, totalSessions: number): number {
  if (totalSessions <= 0) return 0;
  const pct = (effectivePresent / totalSessions) * 100;
  if (pct >= 75) return 0;
  return Math.max(0, Math.ceil(3 * totalSessions - 4 * effectivePresent));
}

export function computeEffectiveAttendance(
  totalSessions: number,
  regularPresent: number,
  bonusLectures: number
): EffectiveAttendanceMetrics {
  if (totalSessions <= 0) {
    return {
      totalSessions: 0,
      regularPresent: 0,
      bonusLectures: Math.max(0, bonusLectures),
      effectivePresent: 0,
      regularPercentage: 100,
      effectivePercentage: 100,
      riskTier: 'Safe',
      classesNeededFor75: 0,
    };
  }

  const safeRegular = Math.max(0, regularPresent);
  const safeBonus = Math.max(0, bonusLectures);
  const effectivePresent = Math.min(totalSessions, safeRegular + safeBonus);

  const regularPercentage = Math.round((Math.min(totalSessions, safeRegular) / totalSessions) * 1000) / 10;
  const effectivePercentage = Math.round((effectivePresent / totalSessions) * 1000) / 10;
  const riskTier = classifyAttendanceRisk(effectivePercentage, totalSessions);
  const classesNeededFor75 = calculateClassesNeededFor75(effectivePresent, totalSessions);

  return {
    totalSessions,
    regularPresent: safeRegular,
    bonusLectures: safeBonus,
    effectivePresent,
    regularPercentage,
    effectivePercentage,
    riskTier,
    classesNeededFor75,
  };
}
