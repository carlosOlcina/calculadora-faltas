import 'server-only';

export interface RankDefinition {
  id: string;
  name: string;
  minAbsencePercentage: number;
}

export interface RankTier extends RankDefinition {
  level: number;
}

export interface UserAttendanceMetricsInput {
  userId: string;
  name: string;
  courseTotalHours: number;
  convalidatedHours: number;
  totalMissedHours: number;
}

export interface ResolvedUserRank {
  userId: string;
  name: string;
  absencePercentage: number;
  totalMissedHours: number;
  effectiveCourseTotalHours: number;
  rank: RankTier | null;
  nextRank: RankTier | null;
}

export interface GlobalRankingItem {
  position: number;
  userId: string;
  name: string;
  rank: RankTier | null;
  absencePercentage: number;
  totalMissedHours: number;
  effectiveCourseTotalHours: number;
}

const BASIS_POINTS_SCALE = 10_000;

/**
 * Ordena los rangos de menor a mayor porcentaje mínimo requerido y asigna su nivel (1..N).
 */
export function buildRankTiers(ranks: readonly RankDefinition[]): RankTier[] {
  return [...ranks]
    .sort((a, b) => {
      if (a.minAbsencePercentage !== b.minAbsencePercentage) {
        return a.minAbsencePercentage - b.minAbsencePercentage;
      }
      return a.name.localeCompare(b.name, 'es');
    })
    .map((rank, index) => ({
      id: rank.id,
      name: rank.name,
      minAbsencePercentage: rank.minAbsencePercentage,
      level: index + 1,
    }));
}

export function computeEffectiveCourseHours(
  courseTotalHours: number,
  convalidatedHours: number,
): number {
  const safeCourseHours = Math.max(0, courseTotalHours);
  const safeConvalidated = Math.max(0, convalidatedHours);
  return Math.max(0, safeCourseHours - safeConvalidated);
}

/**
 * Calcula el porcentaje global de ausencias injustificadas respecto a las horas efectivas del curso,
 * redondeado a 2 decimales.
 */
export function computeAbsencePercentage(
  totalMissedHours: number,
  effectiveCourseTotalHours: number,
): number {
  const safeMissed = Math.max(0, totalMissedHours);
  const safeTotal = Math.max(0, effectiveCourseTotalHours);

  if (safeTotal <= 0 || safeMissed <= 0) {
    return 0;
  }

  return Math.round((safeMissed / safeTotal) * 10_000) / 100;
}

/**
 * Resuelve el rango correspondiente al usuario comparando mediante multiplicación cruzada entera
 * para evitar errores de punto flotante (p. ej. 29/100 * 100 = 28.999999999999996).
 */
export function resolveRankForAttendance(
  totalMissedHours: number,
  effectiveCourseTotalHours: number,
  tiers: readonly RankTier[],
): { rank: RankTier | null; nextRank: RankTier | null } {
  if (tiers.length === 0) {
    return { rank: null, nextRank: null };
  }

  const safeMissed = Math.max(0, totalMissedHours);
  const safeTotal = Math.max(0, effectiveCourseTotalHours);

  let matchedIndex = -1;
  for (let i = 0; i < tiers.length; i += 1) {
    const thresholdBasisPoints = Math.round(tiers[i].minAbsencePercentage * 100);
    const qualifies =
      safeTotal === 0
        ? thresholdBasisPoints === 0
        : safeMissed * BASIS_POINTS_SCALE >= thresholdBasisPoints * safeTotal;

    if (qualifies) {
      matchedIndex = i;
    } else {
      break;
    }
  }

  return {
    rank: matchedIndex >= 0 ? tiers[matchedIndex] : null,
    nextRank: matchedIndex + 1 < tiers.length ? tiers[matchedIndex + 1] : null,
  };
}

/**
 * Ordena dos usuarios de mayor a menor porcentaje real de ausencia (del más faltón al menos faltón),
 * desempatando por horas faltadas y finalmente por nombre alfabético.
 */
export function compareUsersByAbsenceDesc(
  a: UserAttendanceMetricsInput,
  b: UserAttendanceMetricsInput,
): number {
  const missedA = Math.max(0, a.totalMissedHours);
  const missedB = Math.max(0, b.totalMissedHours);
  const totalA = computeEffectiveCourseHours(
    a.courseTotalHours,
    a.convalidatedHours,
  );
  const totalB = computeEffectiveCourseHours(
    b.courseTotalHours,
    b.convalidatedHours,
  );

  const numA = totalA > 0 ? missedA : 0;
  const denA = totalA > 0 ? totalA : 1;
  const numB = totalB > 0 ? missedB : 0;
  const denB = totalB > 0 ? totalB : 1;

  const ratioDiff = numB * denA - numA * denB;
  if (ratioDiff !== 0) {
    return ratioDiff;
  }

  if (missedB !== missedA) {
    return missedB - missedA;
  }

  const nameComparison = a.name.localeCompare(b.name, 'es', {
    sensitivity: 'base',
  });
  if (nameComparison !== 0) {
    return nameComparison;
  }

  return a.userId.localeCompare(b.userId);
}

export function resolveUserRank(
  input: UserAttendanceMetricsInput,
  tiers: readonly RankTier[],
): ResolvedUserRank {
  const effectiveCourseTotalHours = computeEffectiveCourseHours(
    input.courseTotalHours,
    input.convalidatedHours,
  );
  const totalMissedHours = Math.max(0, input.totalMissedHours);
  const absencePercentage = computeAbsencePercentage(
    totalMissedHours,
    effectiveCourseTotalHours,
  );
  const { rank, nextRank } = resolveRankForAttendance(
    totalMissedHours,
    effectiveCourseTotalHours,
    tiers,
  );

  return {
    userId: input.userId,
    name: input.name,
    absencePercentage,
    totalMissedHours,
    effectiveCourseTotalHours,
    rank,
    nextRank,
  };
}

export function buildGlobalRanking(
  users: readonly UserAttendanceMetricsInput[],
  ranks: readonly RankDefinition[],
): GlobalRankingItem[] {
  const tiers = buildRankTiers(ranks);
  const sortedUsers = [...users].sort(compareUsersByAbsenceDesc);

  return sortedUsers.map((user, index) => {
    const resolved = resolveUserRank(user, tiers);
    return {
      position: index + 1,
      userId: resolved.userId,
      name: resolved.name,
      rank: resolved.rank,
      absencePercentage: resolved.absencePercentage,
      totalMissedHours: resolved.totalMissedHours,
      effectiveCourseTotalHours: resolved.effectiveCourseTotalHours,
    };
  });
}
